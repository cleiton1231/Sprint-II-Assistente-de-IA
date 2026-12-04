// Utilitários do EcoMail Triagem.
// - Funções puras (testáveis em Node): safeJsonParse, validateStudy, clampText, formatBytes,
//   formatDuration, escapeHtml.
// - Funções de navegador (imagem, base64, download): usadas apenas pela UI/serviços.
// Nenhuma função daqui faz chamada de rede nem lê chaves.

import { CONFIG } from './config.js';
import { ServiceError } from './services/http.js';

const IMAGE_MIME_RE = /^image\//i;

// Limites do schema de estudo (contrato em docs/contrato-tecnico.md).
const STUDY_LIMITS = Object.freeze({
  summary: 4000,
  topics: 12,
  flashcards: 20,
  quiz: 10,
  glossary: 30,
  gaps: 12,
  risks: 10,
  warnings: 10,
  draftReply: 5000,
  title: 300,
  evidence: 500,
  field: 1200,
  source: 500,
});

// ---------------------------------------------------------------- texto

/**
 * Normaliza e limita um texto ao tamanho máximo.
 * Corta adicionando "…" quando passa do limite (nunca devolve mais que `max` caracteres).
 */
export function clampText(text, max = CONFIG.limits.materialMaxChars) {
  if (text === null || text === undefined) return '';
  let value = String(text).replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : CONFIG.limits.materialMaxChars;
  if (value.length <= limit) return value;
  let cut = value.slice(0, Math.max(0, limit - 1));
  // Evita terminar no meio de um par substituto (emoji).
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return cut + '…';
}

const HTML_ESCAPES = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/** Escapa caracteres perigosos para uso seguro em HTML (defesa em profundidade). */
export function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** Remove acentos e normaliza para comparações simples. */
function normalizeKey(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Remove cercas markdown, comentários de bloco e vírgulas finais de um candidato a JSON. */
function cleanupJsonCandidate(text) {
  return text
    .replace(/^\s*```(?:json|javascript|js)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .replace(/,\s*([}\]])/g, '$1')
    .trim();
}

/**
 * Converte texto em JSON de forma tolerante.
 * Aceita JSON puro, JSON dentro de cercas ```json```, texto explicativo ao redor e
 * vírgulas finais acidentais. Nunca lança.
 *
 * @returns {{ok: boolean, value: any, error: string|null}}
 */
export function safeJsonParse(input) {
  if (input && typeof input === 'object') {
    return { ok: true, value: input, error: null };
  }
  if (typeof input !== 'string') {
    return { ok: false, value: null, error: 'Entrada não textual.' };
  }
  const raw = input.trim();
  if (!raw) return { ok: false, value: null, error: 'Resposta vazia.' };

  const candidates = [];
  const push = (text) => {
    const candidate = typeof text === 'string' ? text.trim() : '';
    if (candidate && !candidates.includes(candidate)) candidates.push(candidate);
  };

  push(raw);
  // Blocos ```json ... ``` (pode haver mais de um; o primeiro costuma ser o válido).
  const fenceRe = /```[a-zA-Z]*\s*([\s\S]*?)```/g;
  let match;
  while ((match = fenceRe.exec(raw)) !== null) push(match[1]);
  push(raw.replace(/```[a-zA-Z]*/g, '').replace(/```/g, ''));

  // Recorta do primeiro "{" ao último "}" e do primeiro "[" ao último "]".
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) push(raw.slice(firstBrace, lastBrace + 1));
  const firstBracket = raw.indexOf('[');
  const lastBracket = raw.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) push(raw.slice(firstBracket, lastBracket + 1));

  // Última tentativa: limpar cercas/vírgulas finais.
  for (const candidate of [...candidates]) {
    const cleaned = cleanupJsonCandidate(candidate);
    if (cleaned && !candidates.includes(cleaned)) candidates.push(cleaned);
  }

  for (const candidate of candidates) {
    try {
      return { ok: true, value: JSON.parse(candidate), error: null };
    } catch {
      // tenta o próximo candidato
    }
  }
  return { ok: false, value: null, error: 'JSON inválido.' };
}

// ---------------------------------------------------------------- schema de estudo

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
  if (typeof value === 'number' || typeof value === 'boolean') value = String(value);
  if (typeof value !== 'string') return '';
  return clampText(value, max);
}

function asStringArray(value, maxItems, maxLength) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asString(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function emptyStudy() {
  return {
    summary: '',
    intent: 'outro',
    intentEvidence: '',
    senderTone: 'neutro',
    toneEvidence: '',
    urgency: 'baixa',
    urgencyReason: '',
    topics: [],
    flashcards: [],
    quiz: [],
    glossary: [],
    gaps: [],
    risks: [],
    draftReply: '',
    warnings: [],
  };
}

function pickEnum(value, allowed, fallback) {
  const normalized = asString(value, 40)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return allowed.includes(normalized) ? normalized : fallback;
}

function normalizeRisk(item, index, errors) {
  if (!item || typeof item !== 'object') {
    errors.push(`risks[${index}] não é um objeto.`);
    return null;
  }
  const description = asString(
    pickField(item, ['description', 'descricao', 'descrição', 'detail']),
    STUDY_LIMITS.field,
  );
  if (!description) {
    errors.push(`risks[${index}] sem "description".`);
    return null;
  }
  return {
    type: asString(pickField(item, ['type', 'tipo']), 60) || 'outro',
    description,
    evidence: asString(
      pickField(item, ['evidence', 'evidencia', 'evidência', 'source', 'fonte']),
      STUDY_LIMITS.evidence,
    ),
    severity: pickEnum(pickField(item, ['severity', 'severidade']), ['baixa', 'media', 'alta'], 'media'),
  };
}

function normalizeTopic(item, index, errors) {
  if (typeof item === 'string') {
    const title = asString(item, STUDY_LIMITS.title);
    if (!title) {
      errors.push(`topics[${index}] sem título.`);
      return null;
    }
    return { title, explanation: '', source: '' };
  }
  if (!item || typeof item !== 'object') {
    errors.push(`topics[${index}] não é um objeto.`);
    return null;
  }
  const title = asString(pickField(item, ['title', 'titulo', 'título', 'topic']), STUDY_LIMITS.title);
  if (!title) {
    errors.push(`topics[${index}] sem "title".`);
    return null;
  }
  return {
    title,
    explanation: asString(
      pickField(item, ['explanation', 'explicacao', 'explicação', 'detail', 'descricao']),
      STUDY_LIMITS.field,
    ),
    source: asString(pickField(item, ['source', 'fonte', 'citation', 'citacao', 'trecho']), STUDY_LIMITS.source),
  };
}

function normalizeFlashcard(item, index, errors) {
  if (!item || typeof item !== 'object') {
    errors.push(`flashcards[${index}] não é um objeto.`);
    return null;
  }
  const question = asString(pickField(item, ['question', 'pergunta']), STUDY_LIMITS.field);
  const answer = asString(pickField(item, ['answer', 'resposta']), STUDY_LIMITS.field);
  if (!question || !answer) {
    errors.push(`flashcards[${index}] sem "question"/"answer".`);
    return null;
  }
  return {
    question,
    answer,
    source: asString(pickField(item, ['source', 'fonte', 'citation', 'citacao', 'trecho']), STUDY_LIMITS.source),
  };
}

function normalizeQuizItem(item, index, errors) {
  if (!item || typeof item !== 'object') {
    errors.push(`quiz[${index}] não é um objeto.`);
    return null;
  }
  const question = asString(pickField(item, ['question', 'pergunta']), STUDY_LIMITS.field);
  const options = asStringArray(
    pickField(item, ['options', 'alternativas', 'alternatives', 'opcoes', 'opções', 'choices']),
    6,
    500,
  );
  const correctRaw = pickField(item, [
    'correct',
    'correta',
    'correctIndex',
    'correct_answer',
    'answerIndex',
    'indice',
    'índice',
  ]);
  const correct = Number(correctRaw);

  let invalid = false;
  if (!question) {
    errors.push(`quiz[${index}] sem "question".`);
    invalid = true;
  }
  if (options.length < 2) {
    errors.push(`quiz[${index}] precisa de pelo menos 2 alternativas.`);
    invalid = true;
  }
  if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
    errors.push(`quiz[${index}] com "correct" fora do intervalo.`);
    invalid = true;
  }
  if (invalid) return null;

  return {
    question,
    options,
    correct,
    explanation: asString(
      pickField(item, ['explanation', 'justificativa', 'explicacao', 'explicação']),
      STUDY_LIMITS.field,
    ),
    source: asString(pickField(item, ['source', 'fonte', 'citation', 'citacao', 'trecho']), STUDY_LIMITS.source),
  };
}

function normalizeGlossaryItem(item, index, errors) {
  if (!item || typeof item !== 'object') {
    errors.push(`glossary[${index}] não é um objeto.`);
    return null;
  }
  const term = asString(pickField(item, ['term', 'termo']), STUDY_LIMITS.title);
  const definition = asString(
    pickField(item, ['definition', 'definicao', 'definição', 'meaning']),
    STUDY_LIMITS.field,
  );
  if (!term || !definition) {
    errors.push(`glossary[${index}] sem "term"/"definition".`);
    return null;
  }
  return { term, definition };
}

function normalizeItemList(raw, limit, normalizer, errors, label) {
  if (!Array.isArray(raw)) {
    errors.push(`${label} ausente ou não é uma lista.`);
    return [];
  }
  if (raw.length > limit) {
    errors.push(`${label} acima do limite (${limit} itens).`);
  }
  return raw
    .slice(0, limit)
    .map((item, index) => normalizer(item, index, errors))
    .filter(Boolean);
}

/**
 * Valida e normaliza a saída do serviço de texto.
 * Aceita somente as chaves do contrato (summary/topics/flashcards/quiz/glossary/gaps/warnings),
 * mas também entende os equivalentes em português que o modelo possa devolver.
 *
 * @returns {{ok: boolean, value: object, errors: string[]}}
 */
export function validateStudy(value) {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, value: emptyStudy(), errors: ['A resposta não é um objeto JSON.'] };
  }

  const summary = asString(pickField(value, ['summary', 'resumo']), STUDY_LIMITS.summary);
  if (!summary) errors.push('summary ausente ou vazio.');

  const intent = pickEnum(
    pickField(value, ['intent', 'intencao', 'intenção']),
    ['pedido', 'cobranca', 'reclamacao', 'informacao', 'outro'],
    'outro',
  );
  const intentEvidence = asString(
    pickField(value, ['intentEvidence', 'intent_evidence', 'evidencia_intencao']),
    STUDY_LIMITS.evidence,
  );
  const senderTone = pickEnum(
    pickField(value, ['senderTone', 'sender_tone', 'tom']),
    ['neutro', 'cordial', 'impaciente', 'agressivo', 'urgente'],
    'neutro',
  );
  const toneEvidence = asString(
    pickField(value, ['toneEvidence', 'tone_evidence', 'evidencia_tom']),
    STUDY_LIMITS.evidence,
  );
  const urgency = pickEnum(
    pickField(value, ['urgency', 'urgencia', 'urgência']),
    ['baixa', 'media', 'alta'],
    'baixa',
  );
  const urgencyReason = asString(
    pickField(value, ['urgencyReason', 'urgency_reason', 'justificativa_urgencia']),
    STUDY_LIMITS.field,
  );

  const topics = normalizeItemList(
    pickField(value, ['topics', 'topicos', 'tópicos']),
    STUDY_LIMITS.topics,
    normalizeTopic,
    errors,
    'topics',
  );
  const flashcards = normalizeItemList(
    pickField(value, ['flashcards', 'cards']),
    STUDY_LIMITS.flashcards,
    normalizeFlashcard,
    errors,
    'flashcards',
  );
  const quizRaw = pickField(value, ['quiz', 'questions', 'perguntas']);
  const quiz = Array.isArray(quizRaw)
    ? normalizeItemList(quizRaw, STUDY_LIMITS.quiz, normalizeQuizItem, errors, 'quiz')
    : [];
  const glossary = normalizeItemList(
    pickField(value, ['glossary', 'glossario', 'glossário']),
    STUDY_LIMITS.glossary,
    normalizeGlossaryItem,
    errors,
    'glossary',
  );

  const risksRaw = pickField(value, ['risks', 'riscos']);
  const risks = Array.isArray(risksRaw)
    ? normalizeItemList(risksRaw, STUDY_LIMITS.risks, normalizeRisk, errors, 'risks')
    : [];
  const gapsRaw = pickField(value, ['gaps', 'lacunas']);
  const gaps = asStringArray(Array.isArray(gapsRaw) ? gapsRaw : [], STUDY_LIMITS.gaps, 400);
  const warningsRaw = pickField(value, ['warnings', 'avisos']);
  const warnings = asStringArray(Array.isArray(warningsRaw) ? warningsRaw : [], STUDY_LIMITS.warnings, 400);
  const draftReply = asString(
    pickField(value, ['draftReply', 'draft_reply', 'rascunho', 'resposta']),
    STUDY_LIMITS.draftReply,
  );
  if (!draftReply) errors.push('draftReply ausente ou vazio.');

  const study = {
    summary,
    intent,
    intentEvidence,
    senderTone,
    toneEvidence,
    urgency,
    urgencyReason,
    topics,
    flashcards,
    quiz,
    glossary,
    gaps,
    risks,
    draftReply,
    warnings,
  };

  if (!summary && !topics.length && !flashcards.length && !draftReply) {
    errors.push('Resposta sem conteúdo de triagem aproveitável.');
  }

  return { ok: errors.length === 0, value: study, errors };
}

// ---------------------------------------------------------------- formatação

function trimNumber(value) {
  const rounded = value >= 10 ? value.toFixed(0) : value.toFixed(1);
  return rounded.replace('.', ',').replace(/,0$/, '');
}

/** Formata bytes em B/KB/MB (pt-BR, sem depender de Intl). */
export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${trimNumber(value / 1024)} KB`;
  return `${trimNumber(value / (1024 * 1024))} MB`;
}

/** Formata segundos como mm:ss (ex.: 65 -> "01:05"). */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- navegador

function supportsDom() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

/**
 * Baixa um Blob/texto como arquivo.
 * @returns {boolean} true se o download foi disparado.
 */
export function download(filename, content, mime = 'text/plain;charset=utf-8') {
  if (!supportsDom() || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
  const blob = content instanceof Blob ? content : new Blob([String(content ?? '')], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename || 'download.txt';
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function bytesToBase64(bytes) {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Converte um Blob em base64 puro (sem o prefixo "data:...").
 * Usa FileReader no navegador e arrayBuffer como alternativa.
 */
export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    if (!blob) {
      reject(new ServiceError({ service: 'vision', code: 'UNSUPPORTED', message: 'Blob vazio.' }));
      return;
    }
    if (typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => {
        reject(
          new ServiceError({
            service: 'vision',
            code: 'UNSUPPORTED',
            message: 'Não foi possível ler o arquivo de imagem.',
            cause: reader.error || null,
          }),
        );
      };
      reader.readAsDataURL(blob);
      return;
    }
    if (typeof blob.arrayBuffer !== 'function') {
      reject(
        new ServiceError({
          service: 'vision',
          code: 'UNSUPPORTED',
          message: 'Este navegador não consegue ler o arquivo.',
        }),
      );
      return;
    }
    blob
      .arrayBuffer()
      .then((buffer) => resolve(bytesToBase64(new Uint8Array(buffer))))
      .catch((error) =>
        reject(
          new ServiceError({
            service: 'vision',
            code: 'UNSUPPORTED',
            message: 'Não foi possível ler o arquivo de imagem.',
            cause: error,
          }),
        ),
      );
  });
}

function decodeWithImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = 'async';
    image.onload = () =>
      resolve({
        source: image,
        width: image.naturalWidth || image.width,
        height: image.naturalHeight || image.height,
        release: () => URL.revokeObjectURL(url),
      });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao decodificar a imagem.'));
    };
    image.src = url;
  });
}

/**
 * Redimensiona e reencoda a imagem como JPEG (remove EXIF e limita o tamanho).
 * Lança ServiceError:
 *  - PAYLOAD quando o arquivo passa de CONFIG.limits.imageMaxBytes;
 *  - UNSUPPORTED quando o navegador não consegue processar a imagem.
 *
 * @returns {Promise<{blob: Blob, dataUrl: string, width: number, height: number}>}
 */
export async function downscaleImage(file, options = {}) {
  const maxSide = Number.isFinite(options.maxSide) ? options.maxSide : CONFIG.limits.imageMaxSide;
  const quality = Math.min(1, Math.max(0.1, Number.isFinite(options.quality) ? options.quality : CONFIG.limits.imageJpegQuality));

  if (!file) {
    throw new ServiceError({ service: 'vision', code: 'UNSUPPORTED', message: 'Nenhuma imagem foi enviada.' });
  }
  if (typeof file.size !== 'number' || typeof file.type !== 'string') {
    throw new ServiceError({ service: 'vision', code: 'UNSUPPORTED', message: 'Arquivo de imagem inválido.' });
  }
  if (!IMAGE_MIME_RE.test(file.type)) {
    throw new ServiceError({
      service: 'vision',
      code: 'UNSUPPORTED',
      message: 'Formato de imagem não suportado. Envie JPG, PNG ou WebP.',
    });
  }
  if (file.size === 0) {
    throw new ServiceError({ service: 'vision', code: 'PAYLOAD', message: 'A imagem está vazia.' });
  }
  if (file.size > CONFIG.limits.imageMaxBytes) {
    throw new ServiceError({
      service: 'vision',
      code: 'PAYLOAD',
      message: `Imagem grande demais (${formatBytes(file.size)}). O limite é 10 MB.`,
    });
  }

  const hasBitmap = typeof createImageBitmap === 'function';
  const hasImageElement = typeof Image === 'function' && typeof URL !== 'undefined';
  if (!supportsDom() || (!hasBitmap && !hasImageElement)) {
    throw new ServiceError({
      service: 'vision',
      code: 'UNSUPPORTED',
      message: 'Este navegador não consegue processar a imagem. Use outro navegador.',
    });
  }

  let decoded;
  try {
    if (hasBitmap) {
      let bitmap;
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch {
        // Safari antigo ignora a opção; tenta sem ela.
        bitmap = await createImageBitmap(file);
      }
      decoded = {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close?.(),
      };
    } else {
      decoded = await decodeWithImageElement(file);
    }
  } catch (error) {
    throw new ServiceError({
      service: 'vision',
      code: 'UNSUPPORTED',
      message: 'Não foi possível abrir a imagem. Tente outra foto.',
      cause: error,
    });
  }

  try {
    const { width, height } = decoded;
    if (!width || !height) {
      throw new Error('Dimensões inválidas.');
    }
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponível.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Fundo branco: JPEG não tem transparência (evita fundo preto em PNGs).
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    let blob = null;
    if (typeof canvas.toBlob === 'function') {
      blob = await new Promise((resolve) => canvas.toBlob((result) => resolve(result), 'image/jpeg', quality));
    }
    if (!blob) {
      // Fallback: converte o dataURL em Blob.
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      blob = new Blob([bytes], { type: 'image/jpeg' });
    }

    return { blob, dataUrl, width: targetWidth, height: targetHeight };
  } catch (error) {
    throw new ServiceError({
      service: 'vision',
      code: 'UNSUPPORTED',
      message: 'Não foi possível redimensionar a imagem.',
      cause: error,
    });
  } finally {
    decoded.release?.();
  }
}

// ---------------------------------------------------------------- auxiliares gerais

/** Debounce simples com cancelamento. */
export function debounce(fn, wait = 300) {
  let timer = null;
  function debounced(...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, wait);
  }
  debounced.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return debounced;
}

/** Identificador único curto (para histórico/auditoria). */
export function uid(prefix = 'id') {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

/** Normaliza uma string de qualidade vinda do modelo para alta|media|baixa. */
export function normalizeQuality(value) {
  const key = normalizeKey(value);
  if (key.startsWith('alt')) return 'alta';
  if (key.startsWith('med') || key.startsWith('méd') || key === 'mid') return 'media';
  if (key.startsWith('baix') || key === 'low') return 'baixa';
  return '';
}
