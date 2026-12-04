#!/usr/bin/env node
// Substitui os placeholders de nome e URL nos documentos e nos slides.
// Uso:
//   node tools/personalizar.mjs --nome1 "Ana Silva" --nome2 "Bruno Souza" \
//     --repo "https://github.com/usuario/repo" --app "https://usuario.github.io/repo/"
// Depois rode: node tools/gerar-pdf.mjs && node tools/empacotar.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
function value(flag) {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : '';
}
const nome1 = value('--nome1');
const nome2 = value('--nome2');
const repo = value('--repo');
const app = value('--app');

if (!nome1 || !nome2 || !repo || !app) {
  console.error('Uso: node tools/personalizar.mjs --nome1 "..." --nome2 "..." --repo "https://github.com/..." --app "https://....github.io/.../"');
  process.exit(1);
}
if (!/^https?:\/\//.test(repo) || !/^https?:\/\//.test(app)) {
  console.error('ERRO: --repo e --app precisam começar com http(s)://');
  process.exit(1);
}

const targets = [
  'README.md',
  'docs/is-canvas.md',
  'docs/riscos-eticos.md',
  'docs/decisoes.md',
  'docs/uso-de-ia.md',
  'docs/roteiro-apresentacao.md',
  'docs/como-testar.md',
  'slides/index.html',
  'slides/README.md',
];

const htmlEscape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let changed = 0;
for (const rel of targets) {
  const file = resolve(process.cwd(), rel);
  let text;
  try { text = await readFile(file, 'utf8'); } catch { continue; }
  const before = text;
  text = text
    .replaceAll('{{NOME_1}}', rel.endsWith('.html') ? htmlEscape(nome1) : nome1)
    .replaceAll('{{NOME_2}}', rel.endsWith('.html') ? htmlEscape(nome2) : nome2)
    .replaceAll('{{REPO_URL}}', repo)
    .replaceAll('{{APP_URL}}', app);
  if (text !== before) {
    await writeFile(file, text, 'utf8');
    console.log(`atualizado: ${rel}`);
    changed += 1;
  }
}
console.log(`\n${changed} arquivo(s) atualizados.`);
console.log('Agora: 1) confira o README/slides; 2) node tools/gerar-pdf.mjs; 3) node tools/empacotar.mjs');
