#!/usr/bin/env node
// Verificação estática do projeto: arquivos obrigatórios, imports locais,
// referências do HTML e vazamento de chaves. Não substitui testes no navegador.
import { readFile, readdir, access } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';

const root = resolve(process.cwd());
const errors = [];
const warnings = [];

const required = [
  'index.html', 'css/styles.css', 'js/app.js', 'js/ui.js', 'js/store.js',
  'js/ethics.js', 'js/utils.js', 'js/prompts.js', 'js/config.js',
  'js/services/http.js', 'js/services/vision.js', 'js/services/text.js',
  'js/services/audio.js', 'README.md', 'docs/is-canvas.md',
  'docs/riscos-eticos.md', 'docs/uso-de-ia.md', 'slides/index.html',
  'tools/smoke-api.mjs',
];

const skipDirs = new Set(['.git', 'node_modules', 'assets', '.cache']);
const textExt = new Set(['.html', '.css', '.js', '.mjs', '.json', '.md', '.txt', '.svg']);

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (textExt.has(extname(entry.name).toLowerCase()) || entry.name === '.gitignore') out.push(full);
  }
  return out;
}

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

for (const rel of required) {
  if (!(await exists(join(root, rel)))) errors.push(`arquivo obrigatório ausente: ${rel}`);
}

const keyPatterns = [
  /gsk_[A-Za-z0-9]{20,}/g,
  /AIza[0-9A-Za-z_-]{30,}/g,
  /sk-[A-Za-z0-9]{20,}/g,
];

const files = await walk(root);
for (const file of files) {
  const rel = file.slice(root.length + 1);
  const text = await readFile(file, 'utf8');

  for (const pattern of keyPatterns) {
    for (const match of text.matchAll(pattern)) {
      errors.push(`possível chave em ${rel}: ${match[0].slice(0, 6)}…`);
    }
  }

  if (rel.endsWith('.html')) {
    for (const m of text.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
      const ref = m[1];
      if (/^(https?:|data:|blob:|#|mailto:|javascript:)/.test(ref)) continue;
      const clean = ref.split('?')[0].split('#')[0];
      if (!clean || clean.endsWith('/')) continue;
      const target = resolve(root, clean);
      if (!(await exists(target))) {
        if (clean.includes('assets/screenshots/reais/')) {
          warnings.push(`print pendente (placeholder) em ${rel}: ${ref}`);
        } else {
          errors.push(`referência quebrada em ${rel}: ${ref}`);
        }
      }
    }
  }

  if (/\.(js|mjs)$/.test(rel)) {
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
      const ref = m[1];
      const target = resolve(dirname(file), ref);
      const candidates = [target, `${target}.js`, `${target}.mjs`, join(target, 'index.js')];
      let ok = false;
      for (const c of candidates) if (await exists(c)) { ok = true; break; }
      if (!ok) errors.push(`import não resolvido em ${rel}: ${ref}`);
    }
  }
}

if (!(await exists(join(root, 'docs/slides.pdf')))) {
  warnings.push('docs/slides.pdf ainda não existe (gerar antes da entrega)');
}
if (!(await exists(join(root, 'chaves-teste.txt')))) {
  warnings.push('chaves-teste.txt não existe (criar para o .zip, nunca commitar)');
}

console.log(`Arquivos analisados: ${files.length}`);
for (const w of warnings) console.log(`AVISO: ${w}`);
if (errors.length) {
  console.error('\nFALHAS:');
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log('OK: nenhuma falha estática encontrada.');
