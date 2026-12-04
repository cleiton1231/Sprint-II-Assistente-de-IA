// S2 — Texto (Groq LLM).
// Duas operações:
//  - generateTriage: transforma o material extraído em resumo, tópicos, flashcards, quiz,
//    glossário, lacunas e avisos (grounding obrigatório, com citação literal);
//  - applyInstruction: responde uma instrução/pergunta (inclusive vinda do áudio) com base no e-mail,
//    com citação e "grounded".
// JSON inválido é reparado uma vez; se ainda falhar, lança PARSE com o texto bruto em cause.

import { CONFIG, ERROR_MESSAGES } from '../config.js';
import {
  ANSWER_SYSTEM_PROMPT,
  STUDY_SYSTEM_PROMPT,
  buildAnswerUserPrompt,
  buildStudyRepairPrompt,
  buildStudyUserPrompt,
} from '../prompts.js';
import { ServiceError, fetchJSON } from './http.js';
import { clampText, safeJsonParse, validateStudy } from '../utils.js';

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

function parseStudyContent(content) {
  const parsed = safeJsonParse(content);
  if (!parsed.ok) return { ok: false, study: null, errors: ['JSON inválido.'] };
  const validation = validateStudy(parsed.value);
  return { ok: validation.ok, study: validation.value, errors: validation.errors };
}

/**
 * Gera a triagem e o rascunho de resposta fundamentados no e-mail.
 *
 * @param {{material: string, apiKey: string, signal?: AbortSignal}} params
 * @returns {Promise<{summary: string, topics: Array, flashcards: Array, quiz: Array,
 *   glossary: Array, gaps: string[], warnings: string[]}>}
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
    { role: 'system', content: STUDY_SYSTEM_PROMPT },
    { role: 'user', content: buildStudyUserPrompt(text, tone) },
  ];

  const first = await chatCompletion({
    apiKey,
    messages,
    signal,
    maxTokens: 2500,
    temperature: 0.2,
  });

  let parsed = parseStudyContent(first.content);
  let repaired = false;

  // Reparo único: modelos às vezes devolvem JSON quase válido.
  if (!parsed.ok) {
    const repair = await chatCompletion({
      apiKey,
      messages: [
        { role: 'system', content: STUDY_SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildStudyRepairPrompt({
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
    parsed = parseStudyContent(repair.content);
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
      parsed.study.warnings.push('A resposta pode ter sido cortada pelo limite de tamanho. Revise o material.');
    }
  }

  if (first.finishReason === 'length') {
    parsed.study.warnings.push('A primeira resposta foi truncada pelo limite de tokens; o conteúdo pode estar incompleto.');
  }
  if (repaired) {
    parsed.study.warnings.push('A resposta precisou ser corrigida automaticamente. Revise com atenção.');
  }

  parsed.study.warnings = uniqueWarnings(parsed.study.warnings);
  return parsed.study;
}

/**
 * Responde uma pergunta do estudante com base no material.
 *
 * @param {{material: string, question: string, apiKey: string, signal?: AbortSignal}} params
 * @returns {Promise<{answer: string, citation: string, grounded: boolean, warnings: string[]}>}
 */
export async function applyInstruction({ material, question, tone = 'formal', apiKey, signal } = {}) {
  if (!apiKey) {
    throw new ServiceError({ service: SERVICE, code: 'NO_KEY' });
  }
  const text = clampText(material, CONFIG.limits.materialMaxChars);
  const ask = clampText(question, 2000);
  if (!text) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Analise uma imagem primeiro para ter material antes de perguntar.',
    });
  }
  if (!ask) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Digite ou grave uma pergunta antes de enviar.',
    });
  }

  const { content, finishReason } = await chatCompletion({
    apiKey,
    messages: [
      { role: 'system', content: ANSWER_SYSTEM_PROMPT },
      { role: 'user', content: buildAnswerUserPrompt({ material: text, question: ask, tone }) },
    ],
    signal,
    maxTokens: 800,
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
  const answer = asString(pickField(result, ['answer', 'resposta']), 2000);
  if (!answer) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'A resposta veio vazia. Tente reformular a pergunta.',
      cause: { raw: clampText(content, 2000) },
    });
  }

  const citation = asString(
    pickField(result, ['citation', 'citacao', 'citação', 'source', 'fonte']),
    800,
  );
  const groundedFlag = pickField(result, ['grounded', 'baseado_no_material', 'fundamentado']);
  let grounded = groundedFlag === true || groundedFlag === 'true';
  const warnings = asStringArray(pickField(result, ['warnings', 'avisos']), 10, 300);

  // Sem citação não há como sustentar a resposta no material.
  if (!citation) grounded = false;
  if (/n[aã]o consta no material/i.test(answer)) grounded = false;
  if (!grounded && !warnings.length) {
    warnings.push('A resposta não foi encontrada no material enviado. Trate como dúvida para revisar.');
  }
  if (finishReason === 'length') {
    warnings.push('A resposta pode ter sido cortada pelo limite de tamanho.');
  }

  return { answer, citation, grounded, warnings: uniqueWarnings(warnings) };
}

// Aliases históricos (compatibilidade com o contrato anterior).
export const generateStudy = generateTriage;
export const answerQuestion = applyInstruction;
