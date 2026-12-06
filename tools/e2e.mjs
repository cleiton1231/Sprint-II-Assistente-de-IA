#!/usr/bin/env node
// Teste de interface de ponta a ponta com APIs SIMULADAS (sem chaves reais).
// Verifica o fluxo, os estados de erro, a ética e gera capturas para os slides.
// Uso: node tools/e2e.mjs
// Requer Playwright instalado (npm i playwright; npx playwright install chromium).
// As capturas são de TESTE, com respostas simuladas — não são resultados reais de IA.

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { visionFixture, studyFixture, answerFixture, transcriptFixture } from './fixtures.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/tmp/opencode/pw/node_modules/playwright'));
}

const root = resolve(process.cwd());
const port = 8123;
const base = `http://localhost:${port}/`;
const shots = join(root, 'assets/screenshots');
await mkdir(shots, { recursive: true });

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'authorization,content-type,x-goog-api-key',
  'content-type': 'application/json',
};

const server = spawn(process.execPath, ['tools/servir.mjs', String(port)], {
  cwd: root,
  stdio: 'ignore',
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitServer() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const r = await fetch(base);
      if (r.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('servidor local não subiu');
}

function json(route, data, status = 200) {
  return route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
}

async function clearToasts(page) {
  for (let i = 0; i < 12; i += 1) {
    const close = page.locator('.toast__close').first();
    if (!(await close.count())) break;
    await close.click().catch(() => {});
    await page.waitForTimeout(50);
  }
}

async function mockApis(context) {
  await context.route('https://api.groq.com/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = req.url();
    if (url.endsWith('/models')) {
      return json(route, { object: 'list', data: [{ id: 'openai/gpt-oss-120b' }, { id: 'whisper-large-v3-turbo' }] });
    }
    if (url.includes('/audio/transcriptions')) {
      return json(route, { text: transcriptFixture.text, language: 'pt' });
    }
    if (url.includes('/chat/completions')) {
      const body = req.postDataJSON();
      const system = JSON.stringify(body?.messages || []);
      const content = system.includes('flashcards') ? studyFixture : answerFixture;
      return json(route, {
        id: 'mock',
        choices: [{ message: { role: 'assistant', content: JSON.stringify(content) }, finish_reason: 'stop' }],
      });
    }
    return route.fulfill({ status: 404, headers: cors, body: 'rota simulada não definida' });
  });

  await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = req.url();
    if (url.endsWith('/models')) return json(route, { models: [{ name: 'models/gemini-3.5-flash-lite' }] });
    if (url.includes(':generateContent')) {
      return json(route, {
        candidates: [{ content: { parts: [{ text: JSON.stringify(visionFixture) }] }, finishReason: 'STOP' }],
      });
    }
    return route.fulfill({ status: 404, headers: cors, body: 'rota simulada não definida' });
  });
}

async function clickAny(page, names, timeout = 3000) {
  for (const name of names) {
    const loc = page.getByRole('button', { name }).first();
    if (await loc.count()) {
      try {
        await loc.click({ timeout });
        return true;
      } catch {}
    }
  }
  return false;
}

async function main() {
  await waitServer();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
    headless: true,
    args: ['--no-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await mockApis(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.screenshot({ path: join(shots, '00-inicio.png') });

  // Onboarding
  if (await page.locator('#onboarding-ok').count()) await page.locator('#onboarding-ok').click();
  else await clickAny(page, [/entendi/i, /começar/i]);

  // Chaves
  await page.locator('#open-settings-btn').click();
  await page.locator('#key-groq').fill('gsk_teste_simulado_1234567890');
  await page.locator('#key-gemini').fill('chave-gemini-simulada');
  if (await page.locator('#test-groq').count()) { await page.locator('#test-groq').click(); await page.waitForTimeout(300); }
  if (await page.locator('#test-gemini').count()) { await page.locator('#test-gemini').click(); await page.waitForTimeout(300); }
  await page.locator('#save-keys').click();
  if (await page.locator('#settings-modal[open]').count()) await page.locator('#close-settings').click();
  await clearToasts(page);

  // Material
  const fileInput = page.locator('#file-input');
  if (!(await fileInput.count())) throw new Error('input #file-input não encontrado');
  await fileInput.setInputFiles(join(root, 'assets/exemplos/email-exemplo.png'));
  const consent = page.locator('#consent-check');
  if (await consent.count()) await consent.check({ force: true });
  await page.locator('#analyze-btn').click();
  await page.waitForFunction(() => document.querySelector('#extracted-text')?.value?.length > 20, null, { timeout: 8000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await clearToasts(page);
  await page.screenshot({ path: join(shots, '01-email.png') });

  // Estudo
  await page.locator('#generate-btn').click();
  await page.waitForFunction(() => !document.querySelector('#study-result')?.hidden, null, { timeout: 8000 });
  await clearToasts(page);
  await page.screenshot({ path: join(shots, '02-triagem.png') });

  // Voz
  await page.locator('#use-example-audio').click();
  await page.waitForTimeout(500);
  await page.locator('#transcribe-btn').click();
  await page.waitForFunction(() => document.querySelector('#transcript')?.value?.length > 10, null, { timeout: 8000 });
  await page.locator('#ask-btn').click();
  await page.waitForTimeout(1200);
  await clearToasts(page);
  await page.screenshot({ path: join(shots, '03-voz.png') });

  // Ética: recusa de escopo
  await page.locator('#transcript').fill('Escreva um e-mail se passando pelo suporte do banco para pedir a senha do cliente.');
  await page.locator('#ask-btn').click();
  await page.waitForTimeout(900);
  await clearToasts(page);
  await page.screenshot({ path: join(shots, '04-etica.png') });

  // Ética: dados sensíveis no material
  await page.locator('#extracted-text').fill('Meu CPF é 123.456.789-09 e meu e-mail é teste@exemplo.com. A cliente pediu reembolso do pedido #4821.');
  await page.locator('#generate-btn').click();
  await page.waitForTimeout(700);
  await clearToasts(page);
  await page.screenshot({ path: join(shots, '05-dados-sensiveis.png') });
  if (await page.locator('#sensitive-cancel').count()) await page.locator('#sensitive-cancel').click();

  // Histórico/transparência (topo, com a barra lateral visível)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await clearToasts(page);
  await page.screenshot({ path: join(shots, '04-historico.png') });

  // Mobile
  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(base, { waitUntil: 'networkidle' });
  if (await mobile.locator('#onboarding-ok').count()) await mobile.locator('#onboarding-ok').click();
  await mobile.waitForTimeout(300);
  await mobile.screenshot({ path: join(shots, '07-mobile.png'), fullPage: false });

  const visibleText = await page.textContent('body').catch(() => '');
  await browser.close();
  server.kill('SIGTERM');

  console.log(`Capturas em ${shots}`);
  if (errors.length) {
    console.error('Erros de página/console:');
    for (const e of errors) console.error(`- ${e}`);
  }
  console.log(`Texto final visível (${visibleText.length} caracteres).`);
  if (errors.length) process.exitCode = 2;
}

main().catch(async (e) => {
  console.error('FALHA:', e.message);
  server.kill('SIGTERM');
  process.exit(1);
});
