// Camada HTTP dos serviços de IA.
// Responsabilidades:
//  - fetch com timeout (AbortController combinado com um signal externo);
//  - retry para 429/5xx/timeout/rede, respeitando Retry-After;
//  - normalização de falhas em ServiceError (código -> mensagem na UI);
//  - testProvider para os botões "Testar conexão".
// NUNCA loga chaves, headers de autorização ou o corpo completo das requisições.

import { CONFIG, ERROR_MESSAGES } from '../config.js';

/**
 * Erro normalizado de qualquer serviço.
 * Campos do contrato: service, code, message, retryable, retryAfterMs, cause.
 * Campos extras (diagnóstico seguro): status, detail, attempts, scope, cancelled.
 */
export class ServiceError extends Error {
  constructor({
    service = 'api',
    code = 'UNKNOWN',
    message,
    retryable = false,
    retryAfterMs = 0,
    cause = null,
    status = 0,
    detail = '',
    attempts = 0,
    scope = false,
    cancelled = false,
  } = {}) {
    const safeCode = ERROR_MESSAGES[code] ? code : 'UNKNOWN';
    super(message || ERROR_MESSAGES[safeCode]);
    this.name = 'ServiceError';
    this.service = service;
    this.code = safeCode;
    this.retryable = Boolean(retryable);
    this.retryAfterMs = Math.max(0, Number(retryAfterMs) || 0);
    this.cause = cause || null;
    this.status = status;
    this.detail = detail;
    this.attempts = attempts;
    this.scope = Boolean(scope);
    this.cancelled = Boolean(cancelled);
  }

  /** Serialização segura para histórico/log (sem chave, sem headers). */
  toJSON() {
    return {
      name: this.name,
      service: this.service,
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      retryAfterMs: this.retryAfterMs,
      status: this.status,
      detail: this.detail,
      attempts: this.attempts,
      scope: this.scope,
      cancelled: this.cancelled,
    };
  }
}

// Marca (símbolo) com metadados da resposta; não aparece em JSON.stringify nem na UI.
export const RESPONSE_META = Symbol('estudoAtivo.responseMeta');

/** Lê os metadados anexados por fetchJSON (status, duração, tentativas). */
export function getResponseMeta(value) {
  if (!value || typeof value !== 'object') return null;
  return value[RESPONSE_META] || null;
}

const RETRY_DELAYS_MS = [1000, 3000];
const MAX_WAIT_MS = 30000;
const DETAIL_MAX = 240;

function now() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
  return Date.now();
}

function clampDetail(text) {
  if (!text) return '';
  return String(text)
    // remove caracteres de controle que atrapalham a UI
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, DETAIL_MAX);
}

/** Extrai só uma mensagem curta do corpo de erro, sem headers e sem corpo completo. */
function providerDetail(bodyText) {
  if (!bodyText) return '';
  try {
    const parsed = JSON.parse(bodyText);
    const error = parsed?.error;
    const first = Array.isArray(error) ? error[0] : error;
    const message = first?.message || parsed?.message || '';
    const reason = first?.status || first?.reason || first?.code || '';
    return clampDetail([message, reason].filter(Boolean).join(' — '));
  } catch {
    return clampDetail(bodyText);
  }
}

/** Lê Retry-After (segundos ou data HTTP) em milissegundos. */
function parseRetryAfter(response) {
  const header = response?.headers?.get?.('retry-after');
  if (!header) return 0;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return 0;
}

function httpError(status, { service, detail, response }) {
  const base = { service, status, detail };
  const lower = (detail || '').toLowerCase();

  if (status === 401 || status === 403) {
    // 403 também é usado por quota em alguns provedores.
    if (status === 403 && /(quota|rate.?limit|exceeded|billing)/i.test(lower)) {
      return new ServiceError({ ...base, code: 'RATE_LIMIT', retryable: true, retryAfterMs: parseRetryAfter(response) });
    }
    return new ServiceError({ ...base, code: 'INVALID_KEY' });
  }
  if (status === 400 && /(api[ _-]?key|invalid key|key not valid|key expired|credential|unauthenticated)/i.test(lower)) {
    return new ServiceError({ ...base, code: 'INVALID_KEY' });
  }
  if (status === 429) {
    return new ServiceError({
      ...base,
      code: 'RATE_LIMIT',
      retryable: true,
      retryAfterMs: parseRetryAfter(response),
    });
  }
  if (status === 413) return new ServiceError({ ...base, code: 'PAYLOAD' });
  if (status === 400) return new ServiceError({ ...base, code: 'PAYLOAD' });
  if (status === 408 || status === 504) {
    return new ServiceError({ ...base, code: 'TIMEOUT', retryable: true });
  }
  if (status >= 500) {
    return new ServiceError({
      ...base,
      code: 'UNKNOWN',
      retryable: true,
      retryAfterMs: parseRetryAfter(response),
    });
  }
  return new ServiceError({ ...base, code: 'UNKNOWN' });
}

function cancelledError(service) {
  return new ServiceError({
    service,
    code: 'TIMEOUT',
    message: 'Requisição cancelada.',
    retryable: false,
    cancelled: true,
  });
}

/** Espera abortável (para o backoff). */
function wait(ms, signal, service) {
  const delay = Math.min(MAX_WAIT_MS, Math.max(0, Number(ms) || 0));
  return new Promise((resolve, reject) => {
    if (!delay) {
      resolve();
      return;
    }
    if (signal?.aborted) {
      reject(cancelledError(service));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, delay);
    const onAbort = () => {
      cleanup();
      reject(cancelledError(service));
    };
    function cleanup() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function attachMeta(value, meta) {
  if (value && typeof value === 'object') {
    try {
      Object.defineProperty(value, RESPONSE_META, { value: meta, enumerable: false, configurable: true });
    } catch {
      // objetos congelados: segue sem metadados
    }
  }
  return value;
}

/**
 * Uma tentativa de requisição JSON.
 * @returns {Promise<{data: any, meta: {status: number, durationMs: number}}>}
 */
async function runOnce({ url, method, headers, body, timeoutMs, signal, service }) {
  if (signal?.aborted) throw cancelledError(service);

  const controller = new AbortController();
  let timedOut = false;
  let onExternalAbort = null;

  if (signal) {
    onExternalAbort = () => controller.abort();
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  const startedAt = now();
  try {
    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body,
        signal: controller.signal,
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
    } catch (error) {
      if (timedOut) {
        throw new ServiceError({ service, code: 'TIMEOUT', retryable: true, cause: error });
      }
      if (signal?.aborted) throw cancelledError(service);
      if (error?.name === 'AbortError') {
        throw new ServiceError({ service, code: 'TIMEOUT', retryable: true, cause: error });
      }
      if (error instanceof TypeError) {
        throw new ServiceError({ service, code: 'NETWORK', retryable: true, cause: error });
      }
      throw new ServiceError({ service, code: 'UNKNOWN', cause: error });
    }

    const durationMs = Math.round(now() - startedAt);
    let text = '';
    try {
      text = await response.text();
    } catch {
      text = '';
    }

    if (!response.ok) {
      throw httpError(response.status, { service, detail: providerDetail(text), response });
    }
    if (!text || !text.trim()) {
      throw new ServiceError({ service, code: 'EMPTY', status: response.status });
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new ServiceError({
        service,
        code: 'PARSE',
        status: response.status,
        cause: { raw: clampDetail(text) },
        detail: clampDetail(text),
      });
    }

    return { data, meta: { status: response.status, durationMs } };
  } finally {
    if (timer) clearTimeout(timer);
    if (signal && onExternalAbort) signal.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Requisição HTTP que devolve JSON já parseado.
 *
 * Opções:
 *  - method, headers, body, timeoutMs (padrão 20 s), signal
 *  - service: rótulo usado no ServiceError (ex.: 'vision', 'text', 'audio')
 *  - maxRetries: sobrescreve CONFIG.limits.maxRetries
 *  - retryDelaysMs: sobrescreve os atrasos padrão [1000, 3000] (usado nos testes)
 *
 * A duração é anexada ao objeto retornado e pode ser lida com getResponseMeta().
 */
export async function fetchJSON(url, options = {}) {
  const {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = 20000,
    signal,
    service = 'api',
    maxRetries,
    retryDelaysMs,
  } = options;

  const retries = Number.isFinite(maxRetries) ? Math.max(0, Math.floor(maxRetries)) : CONFIG.limits.maxRetries;
  const delays =
    Array.isArray(retryDelaysMs) && retryDelaysMs.length ? retryDelaysMs : RETRY_DELAYS_MS;

  let attempt = 0;
  for (;;) {
    try {
      const { data, meta } = await runOnce({ url, method, headers, body, timeoutMs, signal, service });
      return attachMeta(data, { ...meta, attempts: attempt + 1 });
    } catch (error) {
      const failure =
        error instanceof ServiceError
          ? error
          : new ServiceError({ service, code: 'UNKNOWN', cause: error });

      if (!failure.retryable || attempt >= retries) {
        failure.attempts = attempt + 1;
        throw failure;
      }

      const delay = failure.retryAfterMs > 0 ? failure.retryAfterMs : delays[Math.min(attempt, delays.length - 1)];
      attempt += 1;
      await wait(delay, signal, service);
    }
  }
}

/**
 * Testa a chave de um provedor listando os modelos disponíveis.
 * @returns {Promise<{ok: true, count: number}>}
 */
export async function testProvider({ provider, apiKey, signal, timeoutMs = 20000 } = {}) {
  const id = provider === 'gemini' ? 'gemini' : provider === 'groq' ? 'groq' : null;
  if (!id) {
    throw new ServiceError({
      service: 'api',
      code: 'UNKNOWN',
      message: 'Provedor desconhecido. Use "groq" ou "gemini".',
    });
  }
  if (!apiKey) {
    throw new ServiceError({ service: id, code: 'NO_KEY' });
  }

  const config = CONFIG.providers[id];
  const headers =
    id === 'groq' ? { Authorization: `Bearer ${apiKey}` } : { 'x-goog-api-key': apiKey };

  const data = await fetchJSON(`${config.baseUrl}/models`, {
    method: 'GET',
    headers,
    timeoutMs,
    signal,
    service: id,
    maxRetries: 0, // o botão de teste deve responder rápido
  });

  const list = id === 'groq' ? data?.data : data?.models;
  const count = Array.isArray(list) ? list.length : 0;
  return { ok: true, count };
}
