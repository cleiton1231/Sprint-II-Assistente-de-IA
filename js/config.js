// config.js
// Valores fixos do projeto (modelos padrão, limites) e leitura/gravação da chave.
// IMPORTANTE: nenhuma chave de API fica escrita no código. A chave é digitada
// pelo usuário na interface. Por padrão ela fica só no campo da tela.
// Se o usuário marcar "lembrar nesta aba", vai para o sessionStorage (some ao fechar a aba).
// Se marcar "lembrar neste navegador", vai para o localStorage (fica até clicar em
// "Esquecer chave"). As duas opções começam desmarcadas e são escolha do usuário.

// Modelos padrão de cada serviço (o usuário pode trocar em "Modelos de IA (avançado)", na etapa 1).
export const MODELOS_PADRAO = {
  texto: "gemini-3.8-flash",                 // serviço 3: LLM (análise + reescrita)
  visao: "gemini-3.5-flash",                 // serviço 1: visão computacional / OCR
  stt: "gemini-3.5-transcribe",               // serviço 2a: ditado (fala -> texto)
  tts: "gemini-3.8-flash-tts",              // serviço 2b: leitura em voz alta (texto -> fala)
};

// Voz usada na leitura em voz alta.
export const VOZ_TTS = "Kore";

// Limites de uso (protegem a cota e evitam requisições enormes).
export const LIMITES = {
  maxCaracteres: 8000,                 // tamanho máximo do texto enviado à análise
  maxCaracteresTts: 3000,              // tamanho máximo do texto enviado à leitura em voz alta
  maxImagemBytes: 4 * 1024 * 1024,     // 4 MB
  maxAudioSegundos: 60,                // ditado de até 60 s
  maxAudioBytes: 10 * 1024 * 1024,     // 10 MB para arquivos de áudio enviados
  timeoutMs: 90000,                    // tempo máximo de espera (páginas densas de OCR levam ~45 s)
  maxHistorico: 20,                    // quantidade de análises guardadas na sessão
};

const CHAVE_STORAGE = "textai.chave";
const MODELOS_STORAGE = "textai.modelos";

// ---------- Chave da API (sessionStorage ou, se o usuário pedir, localStorage) ----------
// Devolve { chave, onde }, onde "onde" é "navegador" (localStorage), "aba" (sessionStorage) ou "".
export function lerChaveSalva() {
  try {
    const doNavegador = localStorage.getItem(CHAVE_STORAGE);
    if (doNavegador) return { chave: doNavegador, onde: "navegador" };
    const daAba = sessionStorage.getItem(CHAVE_STORAGE);
    if (daAba) return { chave: daAba, onde: "aba" };
  } catch (e) {
    // armazenamento bloqueado pelo navegador
  }
  return { chave: "", onde: "" };
}

// onde = "navegador" (localStorage) ou "aba" (sessionStorage). Grava em um só lugar.
export function salvarChave(chave, onde) {
  apagarChaveSalva();
  try {
    if (onde === "navegador") localStorage.setItem(CHAVE_STORAGE, chave);
    else sessionStorage.setItem(CHAVE_STORAGE, chave);
  } catch (e) {
    // sem armazenamento: a chave fica só no campo da tela
  }
}

// Apaga a chave dos dois lugares (botão "Esquecer chave").
export function apagarChaveSalva() {
  try {
    sessionStorage.removeItem(CHAVE_STORAGE);
    localStorage.removeItem(CHAVE_STORAGE);
  } catch (e) {
    // nada a fazer
  }
}

// ---------- Modelos editáveis ----------
export function lerModelos() {
  try {
    const salvo = JSON.parse(sessionStorage.getItem(MODELOS_STORAGE) || "{}");
    return { ...MODELOS_PADRAO, ...salvo };
  } catch (e) {
    return { ...MODELOS_PADRAO };
  }
}

export function salvarModelos(modelos) {
  try {
    sessionStorage.setItem(MODELOS_STORAGE, JSON.stringify(modelos));
  } catch (e) {
    // sem sessionStorage: vale só até recarregar a página
  }
}

export function restaurarModelos() {
  try {
    sessionStorage.removeItem(MODELOS_STORAGE);
  } catch (e) {
    // nada a fazer
  }
  return { ...MODELOS_PADRAO };
}
