// Testes das funções puras de js/utils.js — node --test, sem dependências.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  clampText,
  escapeHtml,
  formatBytes,
  formatDuration,
  normalizeQuality,
  safeJsonParse,
  validateTriage,
} from '../js/utils.js';

function validTriage() {
  return {
    summary: 'Resumo do e-mail.',
    intent: 'reclamacao',
    intentEvidence: 'trecho literal',
    senderTone: 'cordial',
    toneEvidence: 'trecho literal',
    urgency: 'media',
    urgencyReason: 'pedido de reembolso',
    topics: [{ title: 'Tópico', explanation: 'Explicação', source: 'trecho literal' }],
    flashcards: [{ question: 'Ação?', answer: 'Detalhe', source: 'trecho literal' }],
    glossary: [{ term: 'Termo', definition: 'Definição' }],
    gaps: ['não consta no e-mail'],
    risks: [{ type: 'dados_sensiveis', description: 'Dado pessoal', evidence: 'trecho', severity: 'media' }],
    draftReply: 'Olá, [completar].',
    warnings: [],
  };
}

// ---------------------------------------------------------------- safeJsonParse

test('safeJsonParse aceita JSON puro', () => {
  const result = safeJsonParse('{"a":1,"b":[2,3]}');
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { a: 1, b: [2, 3] });
  assert.equal(result.error, null);
});

test('safeJsonParse aceita JSON com cerca markdown', () => {
  const result = safeJsonParse('```json\n{"texto":"oi"}\n```');
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { texto: 'oi' });
});

test('safeJsonParse aceita texto explicativo ao redor do JSON', () => {
  const result = safeJsonParse('Segue o resultado:\n{"ok": true}\nEspero ter ajudado.');
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { ok: true });
});

test('safeJsonParse tolera vírgula final acidental', () => {
  const result = safeJsonParse('{"a": 1, "b": 2,}');
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { a: 1, b: 2 });
});

test('safeJsonParse aceita objeto já parseado', () => {
  const result = safeJsonParse({ a: 1 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { a: 1 });
});

test('safeJsonParse rejeita texto vazio', () => {
  const result = safeJsonParse('   ');
  assert.equal(result.ok, false);
  assert.equal(result.value, null);
  assert.match(result.error, /vazia/i);
});

test('safeJsonParse rejeita JSON inválido sem lançar', () => {
  const result = safeJsonParse('isto não é json {quebrado');
  assert.equal(result.ok, false);
  assert.equal(result.value, null);
  assert.ok(result.error);
});

test('safeJsonParse rejeita entrada não textual', () => {
  assert.equal(safeJsonParse(null).ok, false);
  assert.equal(safeJsonParse(42).ok, false);
});

// ---------------------------------------------------------------- validateTriage

test('validateTriage aceita a triagem completa do contrato', () => {
  const result = validateTriage(validTriage());
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.deepEqual(result.errors, []);
  assert.equal(result.value.topics[0].title, 'Tópico');
  assert.equal(result.value.intent, 'reclamacao');
  assert.equal(result.value.urgency, 'media');
  assert.equal(result.value.draftReply, 'Olá, [completar].');
  assert.equal(result.value.risks[0].severity, 'media');
  assert.equal('quiz' in result.value, false);
});

test('validateTriage aceita chaves equivalentes em português', () => {
  const result = validateTriage({
    resumo: 'Resumo',
    topics: [{ titulo: 'T', explicacao: 'E', fonte: 'F' }],
    flashcards: [{ pergunta: 'P?', resposta: 'R', fonte: 'F' }],
    glossario: [{ termo: 'T', definicao: 'D' }],
    lacunas: ['nada'],
    riscos: [{ tipo: 'phishing', descricao: 'Link suspeito', evidencia: 'trecho', severidade: 'alta' }],
    rascunho: 'Olá, [completar].',
    avisos: ['ok'],
  });
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.equal(result.value.summary, 'Resumo');
  assert.equal(result.value.draftReply, 'Olá, [completar].');
  assert.equal(result.value.risks[0].type, 'phishing');
});

test('validateTriage rejeita summary ausente', () => {
  const triage = validTriage();
  delete triage.summary;
  const result = validateTriage(triage);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => /summary/i.test(error)));
  // Ainda devolve o que foi possível aproveitar.
  assert.equal(result.value.topics.length, 1);
});

test('validateTriage rejeita draftReply ausente', () => {
  const triage = validTriage();
  delete triage.draftReply;
  const result = validateTriage(triage);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => /draftReply/i.test(error)));
});

test('validateTriage rejeita topics ausente', () => {
  const triage = validTriage();
  delete triage.topics;
  const result = validateTriage(triage);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => /topics/i.test(error)));
  assert.deepEqual(result.value.topics, []);
});

test('validateTriage corta arrays enormes e sinaliza o limite', () => {
  const triage = validTriage();
  triage.topics = Array.from({ length: 40 }, (_, index) => ({
    title: `Tópico ${index}`,
    explanation: 'x',
    source: 'y',
  }));
  const result = validateTriage(triage);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => /limite/i.test(error)));
  assert.equal(result.value.topics.length, 12);
});

test('validateTriage rejeita entrada que não é objeto', () => {
  assert.equal(validateTriage(null).ok, false);
  assert.equal(validateTriage([]).ok, false);
  assert.equal(validateTriage('texto').ok, false);
});

test('validateTriage ignora o campo legado quiz (não faz parte do contrato)', () => {
  const triage = validTriage();
  triage.quiz = [{ question: 'Q?', options: ['a', 'b'], correct: 0 }];
  const result = validateTriage(triage);
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.equal('quiz' in result.value, false);
});

// ---------------------------------------------------------------- texto e formatação

test('clampText normaliza quebras e limita com reticências', () => {
  assert.equal(clampText('  a\r\nb  ', 100), 'a\nb');
  assert.equal(clampText('abcdef', 4), 'abc…');
  assert.equal(clampText('a\n\n\n\nb', 100), 'a\n\nb');
  assert.equal(clampText(null), '');
});

test('escapeHtml escapa os caracteres perigosos', () => {
  assert.equal(
    escapeHtml('<img src=x onerror="alert(1)">'),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;',
  );
  assert.equal(escapeHtml("O'Reilly & Cia"), 'O&#39;Reilly &amp; Cia');
  assert.equal(escapeHtml(null), '');
});

test('formatBytes usa B, KB e MB', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(1536), '1,5 KB');
  assert.equal(formatBytes(1024 * 1024), '1 MB');
  assert.equal(formatBytes(10 * 1024 * 1024), '10 MB');
  assert.equal(formatBytes('abc'), '0 B');
});

test('formatDuration devolve mm:ss', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(9), '00:09');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(600), '10:00');
  assert.equal(formatDuration(3600), '60:00');
  assert.equal(formatDuration(-5), '00:00');
  assert.equal(formatDuration('abc'), '00:00');
});

test('normalizeQuality entende acentos e inglês', () => {
  assert.equal(normalizeQuality('alta'), 'alta');
  assert.equal(normalizeQuality('média'), 'media');
  assert.equal(normalizeQuality('MÉDIA'), 'media');
  assert.equal(normalizeQuality('baixa'), 'baixa');
  assert.equal(normalizeQuality('low'), 'baixa');
  assert.equal(normalizeQuality('desconhecida'), '');
});
