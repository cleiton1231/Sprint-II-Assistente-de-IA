// history.js
// Histórico das análises da sessão, guardado no sessionStorage (some ao fechar a aba).
// Cada entrada guarda: id, data, serviço de entrada (texto/ocr/voz), texto original,
// a análise do LLM, o texto final (começa igual ao original), as decisões do usuário
// sobre cada sugestão ("aceita" | "ignorada") e se a leitura em voz alta (TTS) foi usada.

import { LIMITES } from "./config.js?v=5";

const CHAVE = "textai.historico";

function ler() {
  try {
    const lista = JSON.parse(sessionStorage.getItem(CHAVE) || "[]");
    return Array.isArray(lista) ? lista : [];
  } catch (e) {
    return [];
  }
}

// Grava a lista. Se faltar espaço no navegador, descarta as entradas mais antigas.
function gravar(lista) {
  let copia = [...lista];
  while (copia.length > 0) {
    try {
      sessionStorage.setItem(CHAVE, JSON.stringify(copia));
      return;
    } catch (e) {
      copia = copia.slice(0, -1); // a lista é da mais nova para a mais antiga
    }
  }
}

// Mais recentes primeiro.
export function listarHistorico() {
  return ler();
}

export function adicionarAoHistorico({ origem, textoOriginal, analise }) {
  const entrada = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    data: new Date().toISOString(),
    origem,            // "texto" | "ocr" | "voz"
    textoOriginal,
    analise,
    textoFinal: textoOriginal, // o texto final começa igual ao original; "Aceitar" vai trocando trechos
    decisoes: {},              // { [indiceDaSugestao]: "aceita" | "ignorada" }
    usouTts: false,
  };
  gravar([entrada, ...ler()].slice(0, LIMITES.maxHistorico));
  return entrada;
}

export function atualizarEntrada(id, parcial) {
  gravar(ler().map((e) => (e.id === id ? { ...e, ...parcial } : e)));
}

export function buscarEntrada(id) {
  return ler().find((e) => e.id === id) || null;
}

export function removerEntrada(id) {
  gravar(ler().filter((e) => e.id !== id));
}

export function limparHistorico() {
  try {
    sessionStorage.removeItem(CHAVE);
  } catch (e) {
    // nada a fazer
  }
}
