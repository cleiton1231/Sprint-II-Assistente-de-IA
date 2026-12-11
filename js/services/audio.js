// services/audio.js
// SERVIÇO 2: áudio / voz, nas duas direções.
//
//  (a) DITADO (fala -> texto, "STT"):
//      grava com MediaRecorder (ou aceita um arquivo de áudio), converte no navegador
//      para WAV 16 kHz mono (formato simples que o Gemini entende bem) e envia como
//      inline_data "audio/wav" com um prompt de transcrição.
//
//  (b) LEITURA EM VOZ ALTA (texto -> fala, "TTS"):
//      pede ao modelo de TTS com responseModalities ["AUDIO"]. A resposta vem como PCM
//      16-bit 24 kHz em base64; colocamos um cabeçalho WAV e tocamos num <audio>.
//      Existe também um plano B: a voz do próprio navegador (speechSynthesis),
//      que NÃO é IA da API e é identificada assim na interface.
//
// Erros: ditado usa o rótulo "Ditado (voz → texto)" e a leitura usa "Leitura em voz alta
// (texto → voz)". Cada um tem mensagens próprias (microfone negado, áudio longo, formato
// inválido, sem fala etc.); erros de API vêm de gemini.js.

import { LIMITES, VOZ_TTS } from "../config.js?v=4";
import {
  chamarGemini, extrairTexto, extrairInline, bytesParaBase64, base64ParaBytes, ErroServico,
} from "../gemini.js?v=4";

const TAXA_STT = 16000; // 16 kHz mono para o ditado
const PROMPT_STT =
  "Transcreva fielmente a fala deste áudio em português do Brasil, com pontuação e " +
  "parágrafos adequados. Não comente, não resuma e não traduza. " +
  "Se não houver fala compreensível, responda exatamente: SEM_FALA";

// ======================= Utilitários de WAV =======================

// Escreve texto ASCII dentro de um DataView (usado no cabeçalho "RIFF", "WAVE"...).
function escreverTexto(visao, posicao, texto) {
  for (let i = 0; i < texto.length; i++) visao.setUint8(posicao + i, texto.charCodeAt(i));
}

// Coloca o cabeçalho WAV (44 bytes) na frente de dados PCM 16-bit mono.
export function pcmParaWav(bytesPcm, taxa) {
  const cabecalho = new DataView(new ArrayBuffer(44));
  escreverTexto(cabecalho, 0, "RIFF");
  cabecalho.setUint32(4, 36 + bytesPcm.length, true);
  escreverTexto(cabecalho, 8, "WAVE");
  escreverTexto(cabecalho, 12, "fmt ");
  cabecalho.setUint32(16, 16, true);          // tamanho do bloco fmt
  cabecalho.setUint16(20, 1, true);           // 1 = PCM
  cabecalho.setUint16(22, 1, true);           // 1 canal (mono)
  cabecalho.setUint32(24, taxa, true);        // taxa de amostragem
  cabecalho.setUint32(28, taxa * 2, true);    // bytes por segundo
  cabecalho.setUint16(32, 2, true);           // bytes por amostra
  cabecalho.setUint16(34, 16, true);          // bits por amostra
  escreverTexto(cabecalho, 36, "data");
  cabecalho.setUint32(40, bytesPcm.length, true);

  const wav = new Uint8Array(44 + bytesPcm.length);
  wav.set(new Uint8Array(cabecalho.buffer), 0);
  wav.set(bytesPcm, 44);
  return wav;
}

// Converte amostras decimais (-1 a 1) em inteiros de 16 bits (little-endian).
function floatParaPcm16(amostras) {
  const saida = new DataView(new ArrayBuffer(amostras.length * 2));
  for (let i = 0; i < amostras.length; i++) {
    const s = Math.max(-1, Math.min(1, amostras[i]));
    saida.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(saida.buffer);
}

// Converte qualquer áudio que o navegador consiga decodificar em WAV 16 kHz mono.
export async function converterParaWav16k(blob) {
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto || !window.OfflineAudioContext) {
    throw new ErroServico("stt", "formato", "este navegador não consegue converter áudio. Tente o Chrome ou o Firefox.");
  }
  const contexto = new Contexto();
  let buffer;
  try {
    buffer = await contexto.decodeAudioData(await blob.arrayBuffer());
  } catch (e) {
    throw new ErroServico("stt", "formato", "não foi possível ler este áudio. Use WAV, MP3, OGG, M4A ou WebM.");
  } finally {
    contexto.close();
  }

  if (buffer.duration > LIMITES.maxAudioSegundos + 1) {
    throw new ErroServico("stt", "tamanho",
      `o áudio tem ${Math.round(buffer.duration)} s; o máximo é ${LIMITES.maxAudioSegundos} s.`);
  }

  // Reamostra para 16 kHz mono usando um contexto "offline" (renderiza sem tocar).
  const offline = new OfflineAudioContext(1, Math.ceil(buffer.duration * TAXA_STT), TAXA_STT);
  const fonte = offline.createBufferSource();
  fonte.buffer = buffer;
  fonte.connect(offline.destination);
  fonte.start();
  const renderizado = await offline.startRendering();

  return pcmParaWav(floatParaPcm16(renderizado.getChannelData(0)), TAXA_STT);
}

// ======================= (a) Ditado: fala -> texto =======================

function erroDeMicrofone(e) {
  if (e && (e.name === "NotAllowedError" || e.name === "SecurityError")) {
    return new ErroServico("stt", "microfone", "permissão do microfone negada. Libere o microfone no navegador ou envie um arquivo de áudio.");
  }
  if (e && e.name === "NotFoundError") {
    return new ErroServico("stt", "microfone", "nenhum microfone encontrado neste dispositivo.");
  }
  return new ErroServico("stt", "microfone", "não foi possível usar o microfone.");
}

// Começa a gravar. Devolve { parar(), finalizado } onde "finalizado" resolve com o Blob.
// "aoTempo(segundos)" é chamado várias vezes por segundo para a tela mostrar o cronômetro.
// A gravação para sozinha ao atingir o limite de segundos.
export async function iniciarGravacao(aoTempo) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new ErroServico("stt", "formato", "este navegador não suporta gravação. Envie um arquivo de áudio.");
  }
  let fluxo;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    throw erroDeMicrofone(e);
  }

  const gravador = new MediaRecorder(fluxo);
  const pedacos = [];
  gravador.ondataavailable = (evento) => {
    if (evento.data && evento.data.size > 0) pedacos.push(evento.data);
  };

  const inicio = Date.now();
  const relogio = setInterval(() => {
    const segundos = (Date.now() - inicio) / 1000;
    aoTempo(segundos);
    if (segundos >= LIMITES.maxAudioSegundos) parar();
  }, 250);

  const finalizado = new Promise((resolve) => {
    gravador.onstop = () => {
      clearInterval(relogio);
      fluxo.getTracks().forEach((faixa) => faixa.stop()); // desliga o microfone
      resolve(new Blob(pedacos, { type: gravador.mimeType || "audio/webm" }));
    };
  });

  function parar() {
    if (gravador.state !== "inactive") gravador.stop();
    return finalizado;
  }

  gravador.start();
  return { parar, finalizado };
}

// Função principal do ditado: converte para WAV, envia e devolve { texto, semFala }.
export async function transcreverAudio(blob, { chave, modelo }) {
  if (!blob) throw new ErroServico("stt", "arquivo", "grave ou escolha um áudio primeiro.");
  if (blob.size > LIMITES.maxAudioBytes) {
    throw new ErroServico("stt", "tamanho", `o arquivo é grande demais (máx. ${LIMITES.maxAudioBytes / 1024 / 1024} MB).`);
  }
  const wav = await converterParaWav16k(blob);

  const corpo = {
    contents: [{
      role: "user",
      parts: [
        { inline_data: { mime_type: "audio/wav", data: bytesParaBase64(wav) } }, // o áudio
        { text: PROMPT_STT },                                                    // a instrução
      ],
    }],
  };

  const dados = await chamarGemini({ servico: "stt", modelo, corpo, chave });
  const texto = extrairTexto(dados);
  if (!texto || (texto.length < 30 && texto.includes("SEM_FALA"))) {
    return { texto: "", semFala: true };
  }
  return { texto, semFala: false };
}

// ======================= (b) Leitura: texto -> fala =======================

// Lê a taxa de amostragem do mime type, ex.: "audio/L16;codec=pcm;rate=24000".
function taxaDoMime(mime) {
  const achado = /rate=(\d+)/.exec(mime || "");
  return achado ? Number(achado[1]) : 24000;
}

// Pede a voz ao modelo de TTS. Devolve um Blob WAV pronto para o <audio>.
export async function falarTexto(texto, { chave, modelo }) {
  const limpo = (texto || "").trim();
  if (!limpo) throw new ErroServico("tts", "vazio", "não há texto para ler.");
  if (limpo.length > LIMITES.maxCaracteresTts) {
    throw new ErroServico("tts", "tamanho",
      `texto longo demais para a voz (máx. ${LIMITES.maxCaracteresTts} caracteres). Use a voz do navegador ou reduza o texto.`);
  }

  const corpo = {
    contents: [{ role: "user", parts: [{ text: limpo }] }],
    generationConfig: {
      responseModalities: ["AUDIO"], // pede áudio em vez de texto
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ_TTS } } },
    },
  };

  const dados = await chamarGemini({ servico: "tts", modelo, corpo, chave });
  const inline = extrairInline(dados);
  if (!inline) {
    throw new ErroServico("tts", "vazio", "a API não devolveu áudio. Confira o modelo de voz em “Modelos de IA (avançado)”, na etapa 1.");
  }
  // A resposta é PCM cru; o <audio> precisa de WAV, então adicionamos o cabeçalho.
  const wav = pcmParaWav(base64ParaBytes(inline.data), taxaDoMime(inline.mimeType || inline.mime_type));
  return new Blob([wav], { type: "audio/wav" });
}

// Plano B: voz do navegador (não usa a API, não gasta cota).
export function navegadorSuportaVoz() {
  return "speechSynthesis" in window;
}

export function falarComNavegador(texto) {
  if (!navegadorSuportaVoz()) {
    throw new ErroServico("tts", "formato", "este navegador não tem voz embutida.");
  }
  window.speechSynthesis.cancel();
  const fala = new SpeechSynthesisUtterance(texto);
  fala.lang = "pt-BR";
  window.speechSynthesis.speak(fala);
}

export function pararVozDoNavegador() {
  if (navegadorSuportaVoz()) window.speechSynthesis.cancel();
}
