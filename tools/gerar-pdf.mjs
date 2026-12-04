#!/usr/bin/env node
// Gera docs/slides.pdf a partir de slides/index.html usando Chromium (Playwright).
// Uso: node tools/gerar-pdf.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/tmp/opencode/pw/node_modules/playwright'));
}

const root = resolve(process.cwd());
const port = 8124;
const server = spawn(process.execPath, ['tools/servir.mjs', String(port)], { cwd: root, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitServer() {
  for (let i = 0; i < 50; i += 1) {
    try { const r = await fetch(`http://localhost:${port}/`); if (r.ok) return; } catch {}
    await sleep(100);
  }
  throw new Error('servidor local não subiu');
}

try {
  await access(resolve(root, 'slides/index.html'));
  await waitServer();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
    headless: true,
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/slides/index.html`, { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: resolve(root, 'docs/slides.pdf'),
    width: '13.333in',
    height: '7.5in',
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  await browser.close();
  console.log('OK: docs/slides.pdf');
} catch (e) {
  console.error('FALHA ao gerar PDF:', e.message);
  process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
