// Configuração central do EstudoAtivo.
// NUNCA coloque chaves de API neste arquivo. As chaves vêm da interface do usuário
// e ficam apenas em sessionStorage.
export const APP_NAME = 'EstudoAtivo';
export const APP_VERSION = '1.0.0';

export const CONFIG = Object.freeze({
  providers: {
    groq: {
      id: 'groq',
      label: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      chatModel: 'llama-3.3-70b-versatile',
      audioModel: 'whisper-large-v3-turbo',
      consoleUrl: 'https://console.groq.com/keys',
      docsUrl: 'https://console.groq.com/docs',
    },
    gemini: {
      id: 'gemini',
      label: 'Google Gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      visionModel: 'gemini-2.5-flash',
      consoleUrl: 'https://aistudio.google.com/apikey',
      docsUrl: 'https://ai.google.dev/gemini-api/docs',
    },
  },
  limits: {
    imageMaxBytes: 10 * 1024 * 1024,
    imageMaxSide: 1600,
    imageJpegQuality: 0.85,
    audioMaxSeconds: 120,
    audioMaxBytes: 25 * 1024 * 1024,
    materialMaxChars: 30000,
    historyMax: 30,
    textTimeoutMs: 45000,
    visionTimeoutMs: 60000,
    audioTimeoutMs: 60000,
    maxRetries: 2,
  },
  storage: {
    keys: 'estudoAtivo.keys.v1',
    consent: 'estudoAtivo.consent.v1',
    onboarded: 'estudoAtivo.onboarded.v1',
    history: 'estudoAtivo.history.v1',
    audit: 'estudoAtivo.audit.v1',
  },
  examples: {
    image: './assets/exemplos/material-exemplo.png',
    audio: './assets/exemplos/pergunta-exemplo.mp3',
    audioMime: 'audio/mpeg',
  },
});

export const ERROR_MESSAGES = Object.freeze({
  NO_KEY: 'Configure sua chave em Configurações para usar este serviço.',
  INVALID_KEY: 'Chave inválida ou sem permissão para este serviço. Confira e teste novamente.',
  RATE_LIMIT: 'Limite de uso atingido. Aguarde um pouco ou use outra chave de teste.',
  TIMEOUT: 'O serviço demorou demais. Tente novamente com uma imagem ou áudio menor.',
  NETWORK: 'Sem conexão com o serviço. Verifique sua internet e tente novamente.',
  PAYLOAD: 'Arquivo grande demais. Reduza a imagem (máx. 10 MB) ou o áudio (máx. 2 min).',
  SAFETY: 'O provedor bloqueou este conteúdo. Reformule o pedido ou use outro material.',
  EMPTY: 'O serviço não retornou conteúdo. Tente novamente.',
  PARSE: 'A resposta veio em formato inesperado. Mostramos o texto bruto para revisão.',
  MIC_DENIED: 'Microfone bloqueado. Envie um arquivo de áudio ou libere a permissão.',
  UNSUPPORTED: 'Seu navegador não suporta este recurso. Use o upload de arquivo.',
  UNKNOWN: 'Ocorreu um erro inesperado. Tente novamente.',
});
