// gemini.js
// Cliente REST comum a todos os serviços de IA do TextAI (Google Gemini).
//
// Como a chamada funciona (igual para os 3 serviços):
//   1. Montamos a URL:  https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent
//   2. Enviamos um POST com o corpo em JSON e a chave no CABEÇALHO "x-goog-api-key"
//      (a chave nunca vai na URL, para não aparecer em históricos/logs).
//   3. Se der erro, traduzimos o código HTTP para uma mensagem em português
//      que diz QUAL serviço falhou e POR QUÊ. Assim um serviço com problema
//      não derruba os outros: cada um mostra o seu próprio erro.

import { LIMITES } from "./config.js?v=5";

const URL_BASE = "https://generativelanguage.googleapis.com/v1beta";

// Nome amigável de cada serviço (aparece no começo de toda mensagem de erro).
export const ROTULOS = {
  texto: "Análise de texto (LLM)",
  visao: "Foto → texto (visão/OCR)",
  stt: "Ditado (voz → texto)",
  tts: "Leitura em voz alta (texto → voz)",
  chave: "Teste da chave",
};

// Erro com o serviço de origem. A interface mostra e.message direto ao usuário.
export class ErroServico extends Error {
  constructor(servico, tipo, causa) {
    super(`${ROTULOS[servico] || servico}: ${causa}`);
    this.name = "ErroServico";
    this.servico = servico;
    this.tipo = tipo; // ex.: "sem-chave", "chave", "cota", "rede", "timeout", "bloqueio"...
    this.causa = causa;
  }
}

// ---------- Tradução de erros ----------

// Converte o status HTTP em uma mensagem clara. "msgApi" é o texto devolvido pela própria API.
function erroDeStatus(servico, status, msgApi) {
  const msg = (msgApi || "").slice(0, 200);
  const chaveRuim = /api key|API_KEY/i.test(msg);

  if ((status === 400 && chaveRuim) || status === 401 || status === 403) {
    return new ErroServico(servico, "chave",
      "chave de API inválida ou sem permissão para este modelo. Confira a chave na etapa 1.");
  }
  if (status === 400) {
    return new ErroServico(servico, "requisicao",
      `a API recusou o pedido (400). ${msg || "Verifique o conteúdo enviado."}`);
  }
  if (status === 404) {
    return new ErroServico(servico, "modelo",
      "modelo não encontrado. Corrija o nome do modelo em “Modelos de IA (avançado)”, na etapa 1.");
  }
  if (status === 429) {
    return new ErroServico(servico, "cota",
      "limite de uso (cota) excedido. Espere um pouco e tente de novo.");
  }
  if (status >= 500) {
    return new ErroServico(servico, "servidor",
      `o servidor do Google está com problema (${status}). Tente novamente em instantes.`);
  }
  return new ErroServico(servico, "http", `erro inesperado da API (código ${status}).`);
}

// Converte falhas do fetch (sem resposta HTTP) em mensagens claras.
function erroDeRede(servico, e) {
  if (e instanceof ErroServico) return e;
  if (e && e.name === "AbortError") {
    return new ErroServico(servico, "timeout",
      `a API não respondeu em ${LIMITES.timeoutMs / 1000} segundos. Tente de novo.`);
  }
  if (e instanceof TypeError) {
    return new ErroServico(servico, "rede",
      "sem conexão com a internet (ou o navegador bloqueou o acesso à API).");
  }
  if (e instanceof SyntaxError) {
    return new ErroServico(servico, "json", "a API devolveu uma resposta ilegível.");
  }
  return new ErroServico(servico, "desconhecido", "falha inesperada ao falar com a API.");
}

// Procura sinais de que a resposta foi bloqueada pelos filtros de segurança do Gemini.
function verificarBloqueio(servico, dados) {
  const motivo = dados.promptFeedback && dados.promptFeedback.blockReason;
  if (motivo) {
    throw new ErroServico(servico, "bloqueio",
      `o conteúdo foi bloqueado pelos filtros de segurança do Gemini (${motivo}).`);
  }
  const candidato = dados.candidates && dados.candidates[0];
  if (!candidato) {
    throw new ErroServico(servico, "vazio", "a API não devolveu nenhum resultado.");
  }
  const fim = candidato.finishReason;
  if (["SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"].includes(fim)) {
    throw new ErroServico(servico, "bloqueio",
      `a resposta foi bloqueada pelos filtros de segurança do Gemini (${fim}).`);
  }
}

// ---------- Requisição com timeout ----------

// Faz o fetch com tempo limite (AbortController) e devolve o JSON da resposta.
async function requisitar(servico, url, opcoes, chave) {
  if (!chave) {
    throw new ErroServico(servico, "sem-chave", "informe a chave da API na etapa 1 (Configuração).");
  }
  const controlador = new AbortController();
  const relogio = setTimeout(() => controlador.abort(), LIMITES.timeoutMs);
  try {
    const resposta = await fetch(url, {
      ...opcoes,
      headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
      signal: controlador.signal,
    });
    if (!resposta.ok) {
      const detalhe = await resposta.json().catch(() => null);
      throw erroDeStatus(servico, resposta.status, detalhe && detalhe.error && detalhe.error.message);
    }
    return await resposta.json();
  } catch (e) {
    throw erroDeRede(servico, e);
  } finally {
    clearTimeout(relogio);
  }
}

// ---------- Funções usadas pelos serviços ----------

// Chama o método generateContent de um modelo. "servico" só serve para rotular erros.
export async function chamarGemini({ servico, modelo, corpo, chave }) {
  if (!modelo) {
    throw new ErroServico(servico, "modelo", "nenhum modelo informado. Veja “Modelos de IA (avançado)”, na etapa 1.");
  }
  const url = `${URL_BASE}/models/${encodeURIComponent(modelo)}:generateContent`;
  const dados = await requisitar(servico, url, { method: "POST", body: JSON.stringify(corpo) }, chave);
  verificarBloqueio(servico, dados);
  return dados;
}

// Testa a chave listando 1 modelo (não gasta cota de geração).
export async function testarChave(chave) {
  const url = `${URL_BASE}/models?pageSize=1`;
  await requisitar("chave", url, { method: "GET" }, chave);
  return true;
}

// Junta todos os pedaços de texto da primeira resposta.
export function extrairTexto(dados) {
  const partes = (dados.candidates[0].content && dados.candidates[0].content.parts) || [];
  return partes.map((p) => p.text || "").join("").trim();
}

// Devolve o primeiro dado binário (áudio) da resposta, ou null.
export function extrairInline(dados) {
  const partes = (dados.candidates[0].content && dados.candidates[0].content.parts) || [];
  for (const p of partes) {
    const inline = p.inlineData || p.inline_data;
    if (inline && inline.data) return inline;
  }
  return null;
}

// ---------- Conversões base64 <-> bytes ----------

export function bytesParaBase64(bytes) {
  let texto = "";
  const tamanhoLote = 0x8000; // em lotes, para não estourar a pilha de chamadas
  for (let i = 0; i < bytes.length; i += tamanhoLote) {
    texto += String.fromCharCode(...bytes.subarray(i, i + tamanhoLote));
  }
  return btoa(texto);
}

export function base64ParaBytes(base64) {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}
