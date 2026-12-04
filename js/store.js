/**
 * Persistência local do EcoMail Triagem.
 *
 * Chaves de API: sessionStorage (somem ao fechar a aba).
 * Histórico e auditoria: localStorage (persistem no navegador).
 * Chaves nunca entram no histórico nem na auditoria.
 */

import { CONFIG } from './config.js';

const AUDIT_MAX = 50;

function memoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    }
  };
}

const memory = {
  session: memoryStorage(),
  local: memoryStorage()
};

function getStorage(kind) {
  const name = kind === 'session' ? 'sessionStorage' : 'localStorage';
  try {
    const storage = globalThis[name];
    if (!storage) return memory[kind];
    const probe = '__estudoAtivo_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return memory[kind];
  }
}

function readJSON(kind, key, fallback) {
  try {
    const raw = getStorage(kind).getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(kind, key, value) {
  const storage = getStorage(kind);
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isQuotaError(error) {
  return Boolean(
    error &&
      (error.name === 'QuotaExceededError' ||
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        error.code === 22 ||
        error.code === 1014)
  );
}

function safeString(value, max = 2000) {
  const text = typeof value === 'string' ? value : value == null ? '' : String(value);
  return text.length > max ? text.slice(0, max) : text;
}

function generateId(prefix) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function normalizeEntry(entry) {
  const now = new Date().toISOString();
  return {
    id: typeof entry?.id === 'string' && entry.id ? entry.id : generateId('h'),
    createdAt: typeof entry?.createdAt === 'string' && entry.createdAt ? entry.createdAt : now,
    type: safeString(entry?.type || 'unknown', 40),
    status: safeString(entry?.status || 'success', 20),
    title: safeString(entry?.title || 'Atividade', 120),
    inputPreview: safeString(entry?.inputPreview || '', 200),
    output: entry?.output === undefined ? null : entry.output,
    meta: entry?.meta && typeof entry.meta === 'object' ? entry.meta : {}
  };
}

function readList(key, max) {
  const value = readJSON('local', key, []);
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === 'object' && typeof item.id === 'string').slice(0, max);
}

function persistList(key, list) {
  if (writeJSON('local', key, list)) return true;
  // Provável QuotaExceededError: descarta os mais antigos e tenta de novo.
  let trimmed = list.slice(0, Math.max(1, Math.floor(list.length / 2)));
  while (trimmed.length > 0) {
    try {
      getStorage('local').setItem(key, JSON.stringify(trimmed));
      return true;
    } catch (error) {
      if (!isQuotaError(error)) return false;
      trimmed = trimmed.slice(0, trimmed.length - 1);
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Chaves de API                                                       */
/* ------------------------------------------------------------------ */

function readKeys() {
  const raw = readJSON('session', CONFIG.storage.keys, {});
  if (!raw || typeof raw !== 'object') return { groq: '', gemini: '' };
  return {
    groq: typeof raw.groq === 'string' ? raw.groq : '',
    gemini: typeof raw.gemini === 'string' ? raw.gemini : ''
  };
}

export const keys = {
  get() {
    return readKeys();
  },

  set(next = {}) {
    const current = readKeys();
    const value = {
      groq: typeof next.groq === 'string' ? next.groq.trim() : current.groq,
      gemini: typeof next.gemini === 'string' ? next.gemini.trim() : current.gemini
    };
    writeJSON('session', CONFIG.storage.keys, value);
    return value;
  },

  clear() {
    try {
      getStorage('session').removeItem(CONFIG.storage.keys);
    } catch {
      /* ignora falha de storage */
    }
  },

  has(provider) {
    return Boolean(readKeys()[provider]);
  },

  mask(value) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) return '';
    if (text.length <= 4) return '••••';
    return `••••${text.slice(-4)}`;
  }
};

/* ------------------------------------------------------------------ */
/* Consentimento e onboarding                                          */
/* ------------------------------------------------------------------ */

export const consent = {
  get() {
    try {
      return getStorage('session').getItem(CONFIG.storage.consent) === '1';
    } catch {
      return false;
    }
  },

  set(value = true) {
    try {
      if (value) getStorage('session').setItem(CONFIG.storage.consent, '1');
      else getStorage('session').removeItem(CONFIG.storage.consent);
    } catch {
      /* ignora falha de storage */
    }
  },

  clear() {
    try {
      getStorage('session').removeItem(CONFIG.storage.consent);
    } catch {
      /* ignora falha de storage */
    }
  }
};

export const onboarding = {
  seen() {
    try {
      return getStorage('session').getItem(CONFIG.storage.onboarded) === '1';
    } catch {
      return false;
    }
  },

  markSeen() {
    try {
      getStorage('session').setItem(CONFIG.storage.onboarded, '1');
    } catch {
      /* ignora falha de storage */
    }
  }
};

/* ------------------------------------------------------------------ */
/* Histórico                                                           */
/* ------------------------------------------------------------------ */

export const history = {
  list() {
    return readList(CONFIG.storage.history, CONFIG.limits.historyMax);
  },

  add(entry) {
    const item = normalizeEntry(entry);
    const next = [item, ...history.list()].slice(0, CONFIG.limits.historyMax);
    persistList(CONFIG.storage.history, next);
    return item;
  },

  update(id, patch = {}) {
    const list = history.list();
    const index = list.findIndex((item) => item.id === id);
    if (index === -1) return null;
    const merged = normalizeEntry({ ...list[index], ...patch, id: list[index].id });
    list[index] = merged;
    persistList(CONFIG.storage.history, list);
    return merged;
  },

  remove(id) {
    const list = history.list().filter((item) => item.id !== id);
    persistList(CONFIG.storage.history, list);
  },

  clear() {
    try {
      getStorage('local').removeItem(CONFIG.storage.history);
    } catch {
      /* ignora falha de storage */
    }
  }
};

/* ------------------------------------------------------------------ */
/* Auditoria (sem conteúdo)                                            */
/* ------------------------------------------------------------------ */

export const audit = {
  list() {
    return readList(CONFIG.storage.audit, AUDIT_MAX);
  },

  add(entry = {}) {
    const item = {
      id: generateId('a'),
      at: new Date().toISOString(),
      service: safeString(entry.service || 'desconhecido', 30),
      action: safeString(entry.action || 'envio', 80),
      bytes: Number.isFinite(entry.bytes) ? Math.max(0, Math.round(entry.bytes)) : 0,
      status: safeString(entry.status || 'ok', 20)
    };
    const next = [item, ...audit.list()].slice(0, AUDIT_MAX);
    persistList(CONFIG.storage.audit, next);
    return item;
  },

  clear() {
    try {
      getStorage('local').removeItem(CONFIG.storage.audit);
    } catch {
      /* ignora falha de storage */
    }
  }
};
