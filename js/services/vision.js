// S1 — Visão (Google Gemini).
// Entrada: print/foto do e-mail. Saída: texto extraído, tópicos, qualidade, ilegíveis,
// flag de dados sensíveis e avisos, já normalizados para o contrato do app.
//
// Decisão registrada: quando o modelo preenche "erro_escopo" (imagem que não é um e-mail ou
// documento de atendimento), lançamos ServiceError com code "SAFETY", scope=true e uma mensagem explicando o
// motivo. Assim a UI trata como recusa no mesmo caminho dos demais erros, sem inventar um
// campo novo no contrato de retorno.

import { CONFIG } from '../config.js';
import { VISION_PROMPT } from '../prompts.js';
import { ServiceError, fetchJSON } from './http.js';
import {
  blobToBase64,
  clampText,
  downscaleImage,
  normalizeQuality,
  safeJsonParse,
} from '../utils.js';

const SERVICE = 'vision';

// Finish reasons que indicam bloqueio do provedor.
const BLOCKED_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'IMAGE_SAFETY',
]);

// Detecção local leve (defesa em profundidade quando o modelo não marca o flag).
const LOCAL_SENSITIVE_RE =
  /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b[\w.+-]+@[\w-]+\.[\w.]{2,}\b|\b(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?\d{4,5}[-\s]?\d{4}\b/;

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

function asStringArray(value, maxItems = 20, maxLength = 300) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return clampText(item, maxLength);
      if (item && typeof item === 'object') {
        return asString(pickField(item, ['titulo', 'title', 'topico', 'topic', 'texto', 'text']), maxLength);
      }
      return '';
    })
    .filter(Boolean)
    .slice(0, maxItems);
}

function looksSensitive(text) {
  return LOCAL_SENSITIVE_RE.test(text);
}

/** Extrai o texto das partes da resposta do Gemini. */
function readCandidateText(candidate) {
  const parts = candidate?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((part) => part && part.thought !== true)
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('\n')
    .trim();
}

/**
 * Analisa uma imagem de e-mail ou documento de atendimento.
 *
 * @param {{file: File|Blob, apiKey: string, signal?: AbortSignal}} params
 * @returns {Promise<{text: string, topics: string[], quality: 'alta'|'media'|'baixa',
 *   illegible: string[], sensitive: boolean, warnings: string[], raw: object}>}
 */
export async function analyzeImage({ file, apiKey, signal } = {}) {
  if (!apiKey) {
    throw new ServiceError({ service: SERVICE, code: 'NO_KEY' });
  }
  if (!file) {
    throw new ServiceError({
      service: SERVICE,
      code: 'UNSUPPORTED',
      message: 'Nenhuma imagem foi enviada. Escolha o print do e-mail.',
    });
  }

  // Validação + redimensionamento (remove EXIF, limita a 1600 px, reencoda em JPEG 0.85).
  let prepared;
  try {
    prepared = await downscaleImage(file, {
      maxSide: CONFIG.limits.imageMaxSide,
      quality: CONFIG.limits.imageJpegQuality,
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      error.service = SERVICE;
      throw error;
    }
    throw new ServiceError({
      service: SERVICE,
      code: 'UNSUPPORTED',
      message: 'Não foi possível preparar a imagem.',
      cause: error,
    });
  }

  const base64 = await blobToBase64(prepared.blob);
  const config = CONFIG.providers.gemini;
  const endpoint = `${config.baseUrl}/models/${encodeURIComponent(config.visionModel)}:generateContent`;

  const requestBody = {
    contents: [
      {
        role: 'user',
        parts: [{ text: VISION_PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: base64 } }],
      },
    ],
    // JSON nativo do Gemini reduz respostas com cercas markdown.
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  };

  const data = await fetchJSON(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(requestBody),
    timeoutMs: CONFIG.limits.visionTimeoutMs,
    signal,
    service: SERVICE,
  });

  // Bloqueio reportado fora dos candidatos (promptFeedback).
  const blockReason = data?.promptFeedback?.blockReason;
  if (blockReason) {
    throw new ServiceError({
      service: SERVICE,
      code: 'SAFETY',
      detail: clampText(String(blockReason), 120),
    });
  }

  const candidate = Array.isArray(data?.candidates) ? data.candidates[0] : null;
  const finishReason = candidate?.finishReason;
  if (finishReason && BLOCKED_FINISH_REASONS.has(finishReason)) {
    throw new ServiceError({
      service: SERVICE,
      code: 'SAFETY',
      detail: clampText(String(finishReason), 120),
    });
  }

  const rawText = readCandidateText(candidate);
  if (!rawText) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'A imagem não retornou texto. Tente uma foto mais nítida ou outro print.',
    });
  }

  const parsed = safeJsonParse(rawText);
  if (!parsed.ok || !parsed.value || typeof parsed.value !== 'object') {
    throw new ServiceError({
      service: SERVICE,
      code: 'PARSE',
      message: 'A análise da imagem veio em formato inesperado.',
      cause: { raw: clampText(rawText, 2000) },
      detail: clampText(rawText, 240),
    });
  }
  const result = parsed.value;

  // Recusa de escopo: imagem que não é um e-mail ou documento de atendimento.
  const scopeError = asString(
    pickField(result, ['erro_escopo', 'erroEscopo', 'scope_error', 'scopeError']),
    300,
  );
  if (scopeError) {
    throw new ServiceError({
      service: SERVICE,
      code: 'SAFETY',
      scope: true,
      message: `A imagem não parece ser um e-mail: ${scopeError}`,
      detail: scopeError,
      cause: { raw: result },
    });
  }

  const text = clampText(
    asString(pickField(result, ['texto_extraido', 'text', 'texto']), 20000),
    20000,
  );
  if (!text) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Não foi possível ler texto nesta imagem. Tente novamente com mais luz e foco.',
      cause: { raw: result },
    });
  }

  const topics = asStringArray(pickField(result, ['topicos', 'topics', 'tópicos']), 20, 200);
  const illegible = asStringArray(
    pickField(result, ['ilegivel', 'ilegível', 'illegible', 'ilegiveis']),
    30,
    200,
  );

  let quality = normalizeQuality(pickField(result, ['qualidade', 'quality']));
  if (!quality) quality = text.length < 40 ? 'baixa' : 'media';

  let sensitive = Boolean(
    pickField(result, [
      'dados_sensiveis_detectados',
      'dadosSensiveisDetectados',
      'sensitive',
      'containsSensitive',
    ]),
  );
  if (!sensitive) sensitive = looksSensitive(text);

  const warnings = asStringArray(pickField(result, ['avisos', 'warnings']), 10, 300);
  if (quality === 'baixa') {
    warnings.push('A qualidade da imagem foi classificada como baixa. Confira o texto antes de gerar a triagem.');
  }
  if (illegible.length) {
    warnings.push('Há trechos ilegíveis que não foram transcritos. Revise o texto extraído.');
  }
  if (sensitive) {
    warnings.push(
      'Possível dado pessoal detectado no e-mail. Revise o texto e use a camada ética para mascarar antes de compartilhar.',
    );
  }
  if (finishReason === 'MAX_TOKENS') {
    warnings.push('A transcrição pode ter sido cortada pelo limite de tamanho. Tente uma foto mais focada.');
  }

  return {
    text,
    topics,
    quality,
    illegible,
    sensitive,
    warnings: warnings.slice(0, 12),
    raw: result,
  };
}
