// S2 — Texto (Groq LLM).
// Duas operações:
//  - generateTriage: transforma o e-mail em resumo, classificação, ações, dados extraídos,
//    riscos, lacunas, rascunho de resposta e avisos (grounding obrigatório, com citação literal);
//  - applyInstruction: ajusta o rascunho atual conforme uma instrução (inclusive vinda do áudio),
//    com base no e-mail, devolvendo o rascunho ajustado com citação, "grounded", lacunas e avisos.
// JSON inválido é reparado uma vez; se ainda falhar, lança PARSE com o texto bruto em cause.

import { CONFIG, ERROR_MESSAGES } from '../config.js';
import {
  ADJUST_SYSTEM_PROMPT,
  TRIAGE_SYSTEM_PROMPT,
  buildAdjustUserPrompt,
  buildTriageRepairPrompt,
  buildTriageUserPrompt,
} from '../prompts.js';
import { ServiceError, fetchJSON } from './http.js';
import { clampText, safeJsonParse, validateTriage } from '../utils.js';

const SERVICE = 'text';

function pickField(object, names) {
  if (!object || typeof object !== 'object') return undefined;
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(object, name) && object[name] !== undefined) {
      return object[name];
    }
  }
  return undefined;
}

function asString(value, max) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return clampText(value, max);
}

function asStringArray(value, maxItems = 10, maxLength = 400) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asString(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** Lê o conteúdo textual de um choice no formato OpenAI (string ou array de partes). */
function readMessageContent(choice) {
  const content = choice?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
}

function uniqueWarnings(list) {
  return [...new Set(list.filter(Boolean))].slice(0, 10);
}

/**
 * Chamada única ao chat da Groq, já normalizando erros de provedor.
 * @returns {Promise<{content: string, finishReason: string}>}
 */
async function chatCompletion({ apiKey, messages, signal, maxTokens, temperature = 0.2 }) {
  const config = CONFIG.providers.groq;
  const data = await fetchJSON(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: config.chatModel,
      messages,
      temperature,
      max_tokens: maxTokens,
      reasoning_effort: 'low',
      response_format: { type: 'json_object' },
    }),
    timeoutMs: CONFIG.limits.textTimeoutMs,
    signal,
    service: SERVICE,
  });

  const choice = Array.isArray(data?.choices) ? data.choices[0] : null;
  if (!choice) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'O serviço de texto não retornou resposta.',
    });
  }
  if (choice.finish_reason === 'content_filter') {
    throw new ServiceError({ service: SERVICE, code: 'SAFETY', detail: 'content_filter' });
  }

  const content = readMessageContent(choice);
  if (!content) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'O serviço de texto retornou uma resposta vazia.',
    });
  }
  return { content, finishReason: choice.finish_reason || '' };
}

function parseTriageContent(content) {
  const parsed = safeJsonParse(content);
  if (!parsed.ok) return { ok: false, triage: null, errors: ['JSON inválido.'] };
  const validation = validateTriage(parsed.value);
  return { ok: validation.ok, triage: validation.value, errors: validation.errors };
}

/**
 * Gera a triagem e o rascunho de resposta fundamentados no e-mail.
 *
 * @param {{material: string, apiKey: string, signal?: AbortSignal}} params
 * @returns {Promise<{summary: string, topics: Array, flashcards: Array, glossary: Array,
 *   risks: Array, gaps: string[], draftReply: string, warnings: string[]}>}
 */
export async function generateTriage({ material, tone = 'formal', apiKey, signal } = {}) {
  if (!apiKey) {
    throw new ServiceError({ service: SERVICE, code: 'NO_KEY' });
  }
  const text = clampText(material, CONFIG.limits.materialMaxChars);
  if (!text) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Envie o e-mail (texto ou print) antes de gerar a triagem.',
    });
  }

  const messages = [
    { role: 'system', content: TRIAGE_SYSTEM_PROMPT },
    { role: 'user', content: buildTriageUserPrompt(text, tone) },
  ];

  const first = await chatCompletion({
    apiKey,
    messages,
    signal,
    maxTokens: 2500,
    temperature: 0.2,
  });

  let parsed = parseTriageContent(first.content);
  let repaired = false;

  // Reparo único: modelos às vezes devolvem JSON quase válido.
  if (!parsed.ok) {
    const repair = await chatCompletion({
      apiKey,
      messages: [
        { role: 'system', content: TRIAGE_SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildTriageRepairPrompt({
            material: text,
            previous: first.content,
            errors: parsed.errors,
          }),
        },
      ],
      signal,
      maxTokens: 2500,
      temperature: 0,
    });
    repaired = true;
    parsed = parseTriageContent(repair.content);
    if (!parsed.ok) {
      throw new ServiceError({
        service: SERVICE,
        code: 'PARSE',
        message: 'A resposta veio em formato inesperado. Mostramos o texto bruto para revisão.',
        cause: {
          raw: clampText(repair.content || first.content, 4000),
          errors: parsed.errors,
        },
        detail: clampText(repair.content, 240),
      });
    }
    if (repair.finishReason === 'length') {
      parsed.triage.warnings.push('A resposta pode ter sido cortada pelo limite de tamanho. Revise o material.');
    }
  }

  if (first.finishReason === 'length') {
    parsed.triage.warnings.push('A primeira resposta foi truncada pelo limite de tokens; o conteúdo pode estar incompleto.');
  }
  if (repaired) {
    parsed.triage.warnings.push('A resposta precisou ser corrigida automaticamente. Revise com atenção.');
  }

  parsed.triage.warnings = uniqueWarnings(parsed.triage.warnings);
  return parsed.triage;
}

/**
 * Ajusta o rascunho atual conforme a instrução (digitada ou transcrita do áudio).
 *
 * @param {{material: string, draftReply: string, question: string, tone?: string,
 *   apiKey: string, signal?: AbortSignal}} params
 * @returns {Promise<{draftReply: string, citation: string, grounded: boolean,
 *   gaps: string[], warnings: string[]}>}
 */
export async function applyInstruction({
  material,
  draftReply,
  question,
  tone = 'formal',
  apiKey,
  signal,
} = {}) {
  if (!apiKey) {
    throw new ServiceError({ service: SERVICE, code: 'NO_KEY' });
  }
  const text = clampText(material, CONFIG.limits.materialMaxChars);
  const currentDraft = clampText(draftReply, 6000);
  const ask = clampText(question, 2000);
  if (!text) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Envie o e-mail (texto ou print) antes de aplicar uma instrução.',
    });
  }
  if (!currentDraft) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Gere a triagem e o rascunho antes de aplicar uma instrução por voz.',
    });
  }
  if (!ask) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Digite ou grave uma instrução antes de enviar.',
    });
  }

  const { content, finishReason } = await chatCompletion({
    apiKey,
    messages: [
      { role: 'system', content: ADJUST_SYSTEM_PROMPT },
      {
        role: 'user',
        content: buildAdjustUserPrompt({ material: text, draftReply: currentDraft, question: ask, tone }),
      },
    ],
    signal,
    maxTokens: 1500,
    temperature: 0.2,
  });

  const parsed = safeJsonParse(content);
  if (!parsed.ok || !parsed.value || typeof parsed.value !== 'object') {
    throw new ServiceError({
      service: SERVICE,
      code: 'PARSE',
      message: ERROR_MESSAGES.PARSE,
      cause: { raw: clampText(content, 4000) },
      detail: clampText(content, 240),
    });
  }

  const result = parsed.value;
  // Aceita aliases ("answer", "rascunho") por tolerância; o contrato oficial é draftReply.
  const adjusted = asString(pickField(result, ['draftReply', 'rascunho', 'answer', 'resposta']), 6000);
  if (!adjusted) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'O rascunho ajustado veio vazio. Tente reformular a instrução.',
      cause: { raw: clampText(content, 2000) },
    });
  }

  const citation = asString(
    pickField(result, ['citation', 'citacao', 'citação', 'source', 'fonte']),
    800,
  );
  const groundedFlag = pickField(result, ['grounded', 'baseado_no_material', 'fundamentado']);
  let grounded = groundedFlag === true || groundedFlag === 'true';
  const gaps = asStringArray(pickField(result, ['gaps', 'lacunas']), 10, 300);
  const warnings = asStringArray(pickField(result, ['warnings', 'avisos']), 10, 300);

  // Sem citação, ou com "não consta no e-mail", não há como sustentar o rascunho no e-mail.
  if (!citation || /n[aã]o consta n[oa] (e-?mail|material)/i.test(citation) || /n[aã]o consta n[oa] (e-?mail|material)/i.test(adjusted)) {
    grounded = false;
  }
  if (!grounded && !warnings.length) {
    warnings.push('O ajuste não foi totalmente sustentado pelo e-mail. Revise com atenção antes de usar.');
  }
  if (adjusted.trim() === currentDraft.trim()) {
    warnings.push('O rascunho não mudou. A instrução pode não ter sido aplicável; confira os avisos.');
  }
  if (finishReason === 'length') {
    warnings.push('A resposta pode ter sido cortada pelo limite de tamanho.');
  }

  return { draftReply: adjusted, citation, grounded, gaps, warnings: uniqueWarnings(warnings) };
}
