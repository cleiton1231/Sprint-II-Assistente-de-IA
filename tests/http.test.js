// Testes da camada HTTP (js/services/http.js) — node --test, sem rede real.
// globalThis.fetch é substituído por um mock em cada teste e restaurado no finally.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ServiceError, fetchJSON, getResponseMeta, testProvider } from '../js/services/http.js';

const URL_TESTE = 'https://exemplo.invalido/v1/teste';

async function withFetch(mock, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function abortError() {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

async function expectError(promise, checks) {
  let caught = null;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, 'a promessa deveria ter falhado');
  assert.ok(caught instanceof ServiceError, `esperava ServiceError, veio ${caught?.name}`);
  checks(caught);
  return caught;
}

// ---------------------------------------------------------------- sucesso

test('fetchJSON devolve o JSON parseado e metadados de duração', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({ ok: true, items: [1, 2] });
  };
  try {
    const data = await fetchJSON(URL_TESTE, { service: 'text', maxRetries: 0 });
    assert.deepEqual(data, { ok: true, items: [1, 2] });
    assert.equal(calls, 1);
    const meta = getResponseMeta(data);
    assert.equal(meta.status, 200);
    assert.equal(meta.attempts, 1);
    assert.equal(typeof meta.durationMs, 'number');
    assert.ok(meta.durationMs >= 0);
  } finally {
    globalThis.fetch = original;
  }
});

// ---------------------------------------------------------------- erros HTTP

test('401 vira INVALID_KEY e não é repetido', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({ error: { message: 'Invalid API key' } }, 401);
  };
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'text', retryDelaysMs: [0] }), (error) => {
      assert.equal(error.code, 'INVALID_KEY');
      assert.equal(error.service, 'text');
      assert.equal(error.retryable, false);
      assert.equal(error.status, 401);
    });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test('403 com quota vira RATE_LIMIT repetível', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    jsonResponse({ error: { message: 'Quota exceeded for this project' } }, 403);
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'vision', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'RATE_LIMIT');
      assert.equal(error.retryable, true);
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('400 do Gemini com chave inválida vira INVALID_KEY', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    jsonResponse(
      { error: { message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } },
      400,
    );
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'vision', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'INVALID_KEY');
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('400 comum vira PAYLOAD', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => jsonResponse({ error: { message: 'invalid argument' } }, 400);
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'vision', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'PAYLOAD');
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('413 vira PAYLOAD', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => jsonResponse({ error: { message: 'too large' } }, 413);
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'audio', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'PAYLOAD');
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('429 lê Retry-After em segundos', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    jsonResponse({ error: { message: 'rate limit' } }, 429, { 'retry-after': '2' });
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'groq', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'RATE_LIMIT');
      assert.equal(error.retryable, true);
      assert.equal(error.retryAfterMs, 2000);
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('429 é repetido até o limite e devolve o último erro', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({ error: { message: 'rate limit' } }, 429);
  };
  try {
    await expectError(
      fetchJSON(URL_TESTE, { service: 'text', maxRetries: 1, retryDelaysMs: [0] }),
      (error) => {
        assert.equal(error.code, 'RATE_LIMIT');
        assert.equal(error.attempts, 2);
      },
    );
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test('500 é repetido (máx. CONFIG.limits.maxRetries) e vira UNKNOWN repetível', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({ error: { message: 'internal' } }, 500);
  };
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'text', retryDelaysMs: [0, 0] }), (error) => {
      assert.equal(error.code, 'UNKNOWN');
      assert.equal(error.retryable, true);
      assert.equal(error.attempts, 3);
    });
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = original;
  }
});

test('404 vira UNKNOWN sem repetir', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({ error: { message: 'model not found' } }, 404);
  };
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'text', retryDelaysMs: [0] }), (error) => {
      assert.equal(error.code, 'UNKNOWN');
      assert.equal(error.retryable, false);
    });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});

// ---------------------------------------------------------------- falhas de transporte

test('timeout do cliente vira TIMEOUT', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (url, init) =>
    new Promise((resolve, reject) => {
      const signal = init?.signal;
      const fail = () => reject(abortError());
      if (signal?.aborted) fail();
      else signal?.addEventListener('abort', fail);
    });
  try {
    await expectError(
      fetchJSON(URL_TESTE, { service: 'vision', timeoutMs: 20, maxRetries: 0 }),
      (error) => {
        assert.equal(error.code, 'TIMEOUT');
        assert.equal(error.retryable, true);
      },
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('falha de rede (TypeError) vira NETWORK e é repetida', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new TypeError('Failed to fetch');
  };
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'text', maxRetries: 1, retryDelaysMs: [0] }), (error) => {
      assert.equal(error.code, 'NETWORK');
      assert.equal(error.retryable, true);
      assert.equal(error.attempts, 2);
    });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test('cancelamento externo não é tratado como erro do provedor', async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  globalThis.fetch = (url, init) =>
    new Promise((resolve, reject) => {
      const signal = init?.signal;
      const fail = () => reject(abortError());
      if (signal?.aborted) fail();
      else signal?.addEventListener('abort', fail);
    });
  try {
    setTimeout(() => controller.abort(), 10);
    await expectError(
      fetchJSON(URL_TESTE, { service: 'audio', timeoutMs: 2000, maxRetries: 2, signal: controller.signal }),
      (error) => {
        assert.equal(error.code, 'TIMEOUT');
        assert.equal(error.cancelled, true);
        assert.equal(error.retryable, false);
      },
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('signal já abortado falha antes de chamar fetch', async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  controller.abort();
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({ ok: true });
  };
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'text', signal: controller.signal }), (error) => {
      assert.equal(error.cancelled, true);
    });
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});

// ---------------------------------------------------------------- corpo inválido

test('resposta 200 vazia vira EMPTY', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('', { status: 200 });
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'text', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'EMPTY');
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('resposta 200 que não é JSON vira PARSE', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html>erro</html>', { status: 200 });
  try {
    await expectError(fetchJSON(URL_TESTE, { service: 'vision', maxRetries: 0 }), (error) => {
      assert.equal(error.code, 'PARSE');
      assert.ok(error.cause && typeof error.cause.raw === 'string');
    });
  } finally {
    globalThis.fetch = original;
  }
});

// ---------------------------------------------------------------- testProvider

test('testProvider (groq) lista modelos com Bearer e conta os itens', async () => {
  const original = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, init) => {
    captured = { url, init };
    return jsonResponse({ data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });
  };
  try {
    const result = await testProvider({ provider: 'groq', apiKey: 'chave-falsa-de-teste' });
    assert.deepEqual(result, { ok: true, count: 3 });
    assert.match(captured.url, /\/models$/);
    assert.equal(captured.init.headers.Authorization, 'Bearer chave-falsa-de-teste');
  } finally {
    globalThis.fetch = original;
  }
});

test('testProvider (gemini) usa x-goog-api-key e conta os modelos', async () => {
  const original = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, init) => {
    captured = { url, init };
    return jsonResponse({ models: [{ name: 'm1' }, { name: 'm2' }] });
  };
  try {
    const result = await testProvider({ provider: 'gemini', apiKey: 'chave-falsa-de-teste' });
    assert.deepEqual(result, { ok: true, count: 2 });
    assert.match(captured.url, /\/models$/);
    assert.equal(captured.init.headers['x-goog-api-key'], 'chave-falsa-de-teste');
    assert.equal(captured.init.headers.Authorization, undefined);
  } finally {
    globalThis.fetch = original;
  }
});

test('testProvider sem chave lança NO_KEY sem chamar fetch', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse({});
  };
  try {
    await expectError(testProvider({ provider: 'groq', apiKey: '' }), (error) => {
      assert.equal(error.code, 'NO_KEY');
      assert.equal(error.service, 'groq');
    });
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test('testProvider com provedor desconhecido lança UNKNOWN', async () => {
  await expectError(testProvider({ provider: 'outro', apiKey: 'x' }), (error) => {
    assert.equal(error.code, 'UNKNOWN');
  });
});

// ---------------------------------------------------------------- segurança

test('ServiceError não expõe headers nem a chave em toJSON', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => jsonResponse({ error: { message: 'bad' } }, 401);
  try {
    const error = await expectError(
      fetchJSON(URL_TESTE, {
        service: 'text',
        headers: { Authorization: 'Bearer segredo-que-nao-deve-vazar' },
        maxRetries: 0,
      }),
      () => {},
    );
    const serialized = JSON.stringify(error.toJSON());
    assert.ok(!serialized.includes('segredo-que-nao-deve-vazar'));
    assert.ok(!serialized.toLowerCase().includes('authorization'));
  } finally {
    globalThis.fetch = original;
  }
});
