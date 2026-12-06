#!/usr/bin/env node
// Smoke test manual das APIs (Node 18+).
//
// Uso:
//   node tools/smoke-api.mjs
//
// Lê GROQ_API_KEY/GEMINI_API_KEY do ambiente ou de chaves-teste.txt na raiz do projeto.
// NUNCA imprime o valor das chaves. Para economizar tokens, faz apenas:
//   - GET /models em cada provedor (testProvider);
//   - uma chamada curta de texto na Groq ("responda ok", max_tokens 64).
// Visão e áudio ficam de fora de propósito (custam mais e exigem arquivos binários);
// teste-os pela interface do app.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CONFIG } from '../js/config.js';
import { ServiceError, fetchJSON, testProvider } from '../js/services/http.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEYS_FILE = path.join(ROOT, 'chaves-teste.txt');

function parseKeysFile(filePath) {
  const result = {};
  if (!existsSync(filePath)) return result;
  let content = '';
  try {
    content = readFileSync(filePath, 'utf8');
  } catch {
    return result;
  }
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    // Remove comentário na mesma linha ("gsk_... # criada em ...").
    value = value.replace(/\s+#.*$/, '').trim();
    // Ignora placeholders do modelo (gsk_..., AIza...).
    if (value && !value.endsWith('...')) result[match[1]] = value;
  }
  return result;
}

function loadKeys() {
  const fromFile = parseKeysFile(KEYS_FILE);
  const valid = (value) => (value && !String(value).endsWith('...') ? value : '');
  return {
    groq: valid(process.env.GROQ_API_KEY) || valid(fromFile.GROQ_API_KEY) || '',
    gemini: valid(process.env.GEMINI_API_KEY) || valid(fromFile.GEMINI_API_KEY) || '',
  };
}

function status(value) {
  return value ? 'definida' : 'ausente';
}

function short(text, max = 60) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (value.length <= max) return value || '(vazio)';
  return `${value.slice(0, max)}…`;
}

function describeError(error) {
  if (error instanceof ServiceError) {
    const detail = error.detail ? ` | detalhe: ${short(error.detail, 120)}` : '';
    return `${error.code}: ${error.message}${detail}`;
  }
  return error?.message || String(error);
}

async function main() {
  console.log('EcoMail Triagem — smoke test das APIs');
  console.log('Nenhuma chave será exibida neste teste.\n');

  const keys = loadKeys();
  console.log(`GROQ_API_KEY: ${status(keys.groq)}`);
  console.log(`GEMINI_API_KEY: ${status(keys.gemini)}`);
  if (!keys.groq && !keys.gemini) {
    console.log('\nNenhuma chave encontrada.');
    console.log('Coloque GROQ_API_KEY=... e GEMINI_API_KEY=... em chaves-teste.txt (fora do Git)');
    console.log('ou exporte as variáveis de ambiente. Depois rode de novo.');
    return 0;
  }

  let failures = 0;

  if (keys.groq) {
    try {
      const result = await testProvider({ provider: 'groq', apiKey: keys.groq, timeoutMs: 20000 });
      console.log(`\n[Groq] conexão OK — ${result.count} modelos disponíveis.`);
    } catch (error) {
      failures += 1;
      console.log(`\n[Groq] FALHOU — ${describeError(error)}`);
    }
  } else {
    console.log('\n[Groq] pulado (sem chave).');
  }

  if (keys.gemini) {
    try {
      const result = await testProvider({ provider: 'gemini', apiKey: keys.gemini, timeoutMs: 20000 });
      console.log(`[Gemini] conexão OK — ${result.count} modelos disponíveis.`);
    } catch (error) {
      failures += 1;
      console.log(`[Gemini] FALHOU — ${describeError(error)}`);
    }
  } else {
    console.log('[Gemini] pulado (sem chave).');
  }

  // Chamada mínima de texto (custo desprezível).
  if (keys.groq) {
    try {
      const data = await fetchJSON(`${CONFIG.providers.groq.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keys.groq}`,
        },
        body: JSON.stringify({
          model: CONFIG.providers.groq.chatModel,
          messages: [{ role: 'user', content: 'Responda apenas: ok' }],
          max_tokens: 64,
          reasoning_effort: 'low',
          temperature: 0,
        }),
        timeoutMs: 20000,
        service: 'groq',
        maxRetries: 0,
      });
      const reply = data?.choices?.[0]?.message?.content;
      console.log(`[Texto] chamada curta OK — resposta: ${short(reply, 40)}`);
      console.log(`        modelo: ${CONFIG.providers.groq.chatModel}`);
    } catch (error) {
      failures += 1;
      console.log(`[Texto] FALHOU — ${describeError(error)}`);
    }
  }

  console.log('\nVisão e áudio não são chamados aqui (evita custo e arquivos binários).');
  console.log('Teste S1 e S3 pela interface do app, com a chave configurada em Configurações.');
  console.log(failures === 0 ? '\nSmoke test concluído sem falhas.' : `\nSmoke test terminou com ${failures} falha(s).`);
  return failures === 0 ? 0 : 1;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error('Erro inesperado no smoke test:', describeError(error));
    process.exitCode = 1;
  });
