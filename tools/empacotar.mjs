#!/usr/bin/env node
// Gera o .zip da entrega com o código + slides + chaves-teste.txt na raiz.
// O chaves-teste.txt NUNCA deve estar no Git; ele é adicionado só ao zip.
import { readdir, readFile, access } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(process.cwd());
const out = join(root, 'entrega-sprint3.zip');
const skip = new Set(['.git', 'node_modules', '.cache']);
const skipFiles = new Set(['chaves-teste.txt', 'entrega-sprint3.zip']);

async function exists(p) { try { await access(p); return true; } catch { return false; } }

async function walk(dir, outList = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) await walk(full, outList);
    else if (!skipFiles.has(e.name)) outList.push(relative(root, full));
  }
  return outList;
}

if (!(await exists(join(root, 'chaves-teste.txt')))) {
  console.error('ERRO: crie chaves-teste.txt a partir de chaves-teste.txt.exemplo e preencha com chaves reais de teste.');
  process.exit(1);
}
const keys = await readFile(join(root, 'chaves-teste.txt'), 'utf8');
if (/SUA_CHAVE_AQUI|SUA_CHAVE|gsk_\.\.\.|AIza\.\.\./i.test(keys) || !/GROQ_API_KEY=\S{10,}/.test(keys) || !/GEMINI_API_KEY=\S{10,}/.test(keys)) {
  console.error('ERRO: chaves-teste.txt parece conter placeholders ou está incompleto.');
  process.exit(1);
}
if (!(await exists(join(root, 'docs/slides.pdf')))) {
  console.error('ERRO: docs/slides.pdf não existe. Gere os slides antes de empacotar.');
  process.exit(1);
}

const files = await walk(root);
const args = ['-r', '-q', out, ...files, 'chaves-teste.txt'];
const r = spawnSync('zip', args, { cwd: root, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
console.log(`\nOK: ${out}`);
console.log(`Arquivos: ${files.length} + chaves-teste.txt`);
console.log('Confira: unzip -l entrega-sprint3.zip | head -40');
