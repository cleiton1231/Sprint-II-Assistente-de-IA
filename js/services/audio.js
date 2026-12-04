// S3 — Áudio (Groq Whisper).
// Recebe um Blob de áudio (gravação ou upload) e devolve a transcrição.
// O áudio NUNCA é salvo pelo app; esta função apenas o envia ao provedor.
// A checagem de dados sensíveis é feita pela UI sobre o texto transcrito, antes de ir ao LLM.

import { CONFIG } from '../config.js';
import { ServiceError, fetchJSON } from './http.js';

const SERVICE = 'audio';
const ACCEPTED_MIME_PREFIXES = ['audio/', 'video/'];

function fileNameForType(mime) {
  const type = String(mime || '').toLowerCase();
  if (type.includes('webm')) return 'pergunta.webm';
  if (type.includes('mp4') || type.includes('m4a') || type.includes('aac')) return 'pergunta.m4a';
  if (type.includes('mpeg') || type.includes('mp3')) return 'pergunta.mp3';
  if (type.includes('ogg') || type.includes('opus')) return 'pergunta.ogg';
  if (type.includes('wav')) return 'pergunta.wav';
  return 'pergunta.webm';
}

function isAcceptedAudio(blob) {
  const type = String(blob.type || '').toLowerCase();
  if (!type) return true; // alguns navegadores não informam o MIME
  if (type === 'application/octet-stream') return true;
  return ACCEPTED_MIME_PREFIXES.some((prefix) => type.startsWith(prefix));
}

/**
 * Transcreve um áudio em português.
 *
 * @param {{blob: Blob, apiKey: string, signal?: AbortSignal}} params
 * @returns {Promise<{text: string, language: string, durationSec: number, warnings: string[]}>}
 */
export async function transcribeAudio({ blob, apiKey, signal } = {}) {
  if (!apiKey) {
    throw new ServiceError({ service: SERVICE, code: 'NO_KEY' });
  }
  if (!blob || typeof blob.size !== 'number') {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Nenhum áudio foi gravado ou enviado.',
    });
  }
  if (blob.size === 0) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'O áudio está vazio. Grave novamente.',
    });
  }
  if (blob.size > CONFIG.limits.audioMaxBytes) {
    throw new ServiceError({
      service: SERVICE,
      code: 'PAYLOAD',
      message: 'Áudio grande demais. O limite é 25 MB (cerca de 2 minutos).',
    });
  }
  if (!isAcceptedAudio(blob)) {
    throw new ServiceError({
      service: SERVICE,
      code: 'UNSUPPORTED',
      message: 'Formato de áudio não suportado. Envie MP3, M4A, OGG, WebM ou WAV.',
    });
  }
  if (typeof FormData === 'undefined') {
    throw new ServiceError({
      service: SERVICE,
      code: 'UNSUPPORTED',
      message: 'Este navegador não consegue enviar áudio.',
    });
  }

  const form = new FormData();
  form.append('file', blob, fileNameForType(blob.type));
  form.append('model', CONFIG.providers.groq.audioModel);
  form.append('language', 'pt');
  form.append('response_format', 'json');
  form.append('temperature', '0');

  const data = await fetchJSON(`${CONFIG.providers.groq.baseUrl}/audio/transcriptions`, {
    method: 'POST',
    // NÃO definir Content-Type: o navegador gera o boundary do multipart.
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    timeoutMs: CONFIG.limits.audioTimeoutMs,
    signal,
    service: SERVICE,
  });

  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  if (!text) {
    throw new ServiceError({
      service: SERVICE,
      code: 'EMPTY',
      message: 'Não foi possível entender o áudio. Tente falar mais perto do microfone.',
    });
  }

  const durationRaw = data?.duration ?? data?.x_groq?.duration ?? 0;
  const durationSec = Number.isFinite(Number(durationRaw)) ? Math.max(0, Number(durationRaw)) : 0;
  const language = typeof data?.language === 'string' && data.language ? data.language : 'pt';

  const warnings = [];
  if (language && !/^pt/i.test(language)) {
    warnings.push(`O áudio foi transcrito como "${language}", não português. Confira a transcrição.`);
  }
  if (text.length < 4) {
    warnings.push('A transcrição ficou muito curta. Confira se o microfone captou a pergunta.');
  }

  return { text, language, durationSec, warnings };
}
