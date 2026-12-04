#!/usr/bin/env node
// Testes de erro e de persistência com APIs simuladas. Gera evidências em docs/evidencias/.
// Uso: node tools/e2e-erros.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { visionFixture, studyFixture, transcriptFixture } from './fixtures.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/tmp/opencode/pw/node_modules/playwright')); }

const root = resolve(process.cwd());
const port = 8125;
const base = `http://localhost:${port}/`;
const evidence = join(root, 'docs/evidencias');
await mkdir(evidence, { recursive: true });

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'authorization,content-type,x-goog-api-key',
  'content-type': 'application/json',
};
const mock = { fail: null };
const server = spawn(process.execPath, ['tools/servir.mjs', String(port)], { cwd: root, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitServer() {
  for (let i = 0; i < 50; i += 1) {
    try { if ((await fetch(base)).ok) return; } catch {}
    await sleep(100);
  }
  throw new Error('servidor local não subiu');
}
const json = (route, data, status = 200, extra = {}) => route.fulfill({ status, headers: { ...cors, ...extra }, body: JSON.stringify(data) });

async function mockApis(context) {
  await context.route('https://api.groq.com/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = req.url();
    if (mock.fail === 'text429' && url.includes('/chat/completions')) {
      return json(route, { error: { message: 'rate limit' } }, 429, { 'retry-after': '2' });
    }
    if (url.endsWith('/models')) return json(route, { object: 'list', data: [{ id: 'llama-3.3-70b-versatile' }] });
    if (url.includes('/audio/transcriptions')) return json(route, { text: transcriptFixture.text, language: 'pt' });
    if (url.includes('/chat/completions')) {
      return json(route, { choices: [{ message: { role: 'assistant', content: JSON.stringify(studyFixture) }, finish_reason: 'stop' }] });
    }
    return json(route, { error: 'não simulada' }, 404);
  });

  await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = req.url();
    if (mock.fail === 'vision401' && url.includes(':generateContent')) {
      return json(route, { error: { message: 'API key not valid' } }, 401);
    }
    if (url.endsWith('/models')) return json(route, { models: [{ name: 'models/gemini-2.5-flash' }] });
    if (url.includes(':generateContent')) {
      return json(route, { candidates: [{ content: { parts: [{ text: JSON.stringify(visionFixture) }] }, finishReason: 'STOP' }] });
    }
    return json(route, { error: 'não simulada' }, 404);
  });
}

async function main() {
  await waitServer();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
    headless: true,
    args: ['--no-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await mockApis(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#onboarding-ok').click();
  await page.locator('#open-settings-btn').click();
  await page.locator('#key-groq').fill('gsk_teste_simulado_1234567890');
  await page.locator('#key-gemini').fill('chave-gemini-simulada');
  await page.locator('#save-keys').click();
  await page.locator('#file-input').setInputFiles(join(root, 'assets/exemplos/material-exemplo.png'));
  await page.locator('#consent-check').check({ force: true });
  await page.locator('#analyze-btn').click();
  await page.waitForFunction(() => document.querySelector('#extracted-text')?.value?.length > 20);

  // Exportação bloqueada antes da revisão (T15)
  await page.locator('#generate-btn').click();
  await page.waitForFunction(() => !document.querySelector('#study-result')?.hidden);
  const before = await page.locator('#export-md').isDisabled();
  await page.locator('#review-check').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(evidence, 'T15-exportacao-bloqueada.png') });
  if (!before) throw new Error('exportação deveria estar bloqueada antes da revisão');
  await page.locator('#review-check').check();
  const after = await page.locator('#export-md').isDisabled();
  if (after) throw new Error('exportação deveria liberar após a revisão');

  // Chave inválida na visão (T02)
  mock.fail = 'vision401';
  await page.locator('#analyze-btn').click();
  await page.waitForFunction(() => /Chave inválida/i.test(document.querySelector('#status-vision')?.textContent || ''), null, { timeout: 8000 });
  await page.locator('#status-vision').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(evidence, 'T02-chave-invalida.png') });
  mock.fail = null;

  // Limite de uso no texto (T13)
  mock.fail = 'text429';
  await page.locator('#generate-btn').click();
  await page.waitForFunction(() => /Limite de uso/i.test(document.querySelector('#status-text')?.textContent || ''), null, { timeout: 10000 });
  await page.locator('#status-text').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(evidence, 'T13-rate-limit.png') });
  mock.fail = null;

  // Histórico persiste após reload (T14)
  const beforeReload = await page.locator('#history-list li').count();
  await page.reload({ waitUntil: 'networkidle' });
  const afterReload = await page.locator('#history-list li').count();
  if (afterReload < beforeReload) throw new Error('histórico não persistiu após reload');
  await page.screenshot({ path: join(evidence, 'T14-historico-persistente.png') });

  // Sem chave: abre configurações (T01)
  await page.locator('#open-settings-btn').click();
  await page.locator('#forget-keys').click();
  await page.locator('#close-settings').click();
  await page.locator('#use-example-image').click();
  await page.waitForFunction(() => !document.querySelector('#image-preview-wrap')?.hidden);
  await page.locator('#analyze-btn').click();
  const settingsOpen = await page.locator('#settings-modal[open]').count();
  if (!settingsOpen) throw new Error('sem chave deveria abrir as configurações');
  await page.screenshot({ path: join(evidence, 'T01-sem-chave.png') });

  await browser.close();
  server.kill('SIGTERM');
  console.log('OK: testes de erro e persistência passaram.');
  console.log(`Evidências em ${evidence}`);
  if (errors.length) {
    console.error('Erros de página:', errors);
    process.exitCode = 2;
  }
}

main().catch((e) => {
  console.error('FALHA:', e.message);
  server.kill('SIGTERM');
  process.exit(1);
});
