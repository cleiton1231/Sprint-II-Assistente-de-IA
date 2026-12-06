/**
 * Orquestrador do EcoMail Triagem.
 *
 * Fluxo: e-mail → visão (Gemini) → texto (Groq) → áudio (Groq Whisper) → resposta (Groq).
 * Nenhuma chave é gravada no código. Nenhum fetch de IA é feito aqui: apenas adaptadores.
 */

import { APP_NAME, APP_VERSION, CONFIG, ERROR_MESSAGES } from './config.js';
import * as store from './store.js';
import * as ui from './ui.js';
import {
  classifyRequest,
  injectionHint,
  redact,
  scanSensitive,
  REFUSALS,
  SENSITIVE_TYPE_LABELS
} from './ethics.js';
import { analyzeImage } from './services/vision.js';
import { generateTriage, applyInstruction } from './services/text.js';
import { transcribeAudio } from './services/audio.js';
import { testProvider } from './services/http.js';
import { clampText, downscaleImage, download, formatBytes, formatDuration } from './utils.js';

const IDS = {
  badgeGroq: 'badge-groq',
  badgeGemini: 'badge-gemini',
  openSettings: 'open-settings-btn',
  openHowto: 'open-howto-btn',
  openTransparency: 'open-transparency-btn',
  appVersion: 'app-version',
  statusVision: 'status-vision',
  statusText: 'status-text',
  statusAudio: 'status-audio',
  stepMaterial: 'step-material',
  stepAnalysis: 'step-analysis',
  stepStudy: 'step-study',
  stepAudio: 'step-audio',
  dropzone: 'dropzone',
  pickFile: 'pick-file-btn',
  camera: 'camera-btn',
  useExampleImage: 'use-example-image',
  fileInput: 'file-input',
  cameraInput: 'camera-input',
  imagePreviewWrap: 'image-preview-wrap',
  imagePreview: 'image-preview',
  imageMeta: 'image-meta',
  clearImage: 'clear-image-btn',
  consentCheck: 'consent-check',
  emailPaste: 'email-paste',
  useExampleText: 'use-example-text',
  toneSelect: 'tone-select',
  analyzeBtn: 'analyze-btn',
  analysisEmpty: 'analysis-empty',
  analysisResult: 'analysis-result',
  qualityChip: 'quality-chip',
  visionModelChip: 'vision-model-chip',
  sensitiveAlert: 'sensitive-alert',
  analysisWarnings: 'analysis-warnings',
  extractedText: 'extracted-text',
  charCount: 'char-count',
  analysisTopics: 'analysis-topics',
  analysisIllegible: 'analysis-illegible',
  generateBtn: 'generate-btn',
  visionRefusal: 'vision-refusal',
  studyEmpty: 'study-empty',
  studyRefusal: 'study-refusal',
  studyResult: 'study-result',
  studyMeta: 'study-meta',
  studyTabs: 'study-tabs',
  studySummary: 'tab-summary',
  studyFlashcards: 'tab-flashcards',
  studyDraft: 'tab-draft',
  studyGlossary: 'tab-glossary',
  studyGaps: 'tab-gaps',
  reviewCheck: 'review-check',
  exportMd: 'export-md',
  exportJson: 'export-json',
  recordBtn: 'record-btn',
  stopRecordBtn: 'stop-record-btn',
  recordTimer: 'record-timer',
  recordIndicator: 'record-indicator',
  audioUploadBtn: 'audio-upload-btn',
  audioUpload: 'audio-upload',
  useExampleAudio: 'use-example-audio',
  audioPreviewWrap: 'audio-preview-wrap',
  audioPreview: 'audio-preview',
  audioMeta: 'audio-meta',
  clearAudioBtn: 'clear-audio-btn',
  transcribeBtn: 'transcribe-btn',
  audioNotes: 'audio-notes',
  audioSensitiveAlert: 'audio-sensitive-alert',
  transcript: 'transcript',
  askBtn: 'ask-btn',
  answerArea: 'answer-area',
  historyList: 'history-list',
  historyEmpty: 'history-empty',
  clearHistory: 'clear-history',
  exportHistory: 'export-history',
  exportHistoryJson: 'export-history-json',
  transparencyPanel: 'transparency-panel',
  auditList: 'audit-list',
  auditEmpty: 'audit-empty',
  clearAudit: 'clear-audit',
  onboardingModal: 'onboarding-modal',
  onboardingOk: 'onboarding-ok',
  settingsModal: 'settings-modal',
  closeSettings: 'close-settings',
  keyGroq: 'key-groq',
  keyGemini: 'key-gemini',
  keyGroqHint: 'key-groq-hint',
  keyGeminiHint: 'key-gemini-hint',
  toggleGroq: 'toggle-groq',
  toggleGemini: 'toggle-gemini',
  testGroq: 'test-groq',
  testGemini: 'test-gemini',
  settingsStatus: 'settings-status',
  saveKeys: 'save-keys',
  forgetKeys: 'forget-keys',
  howtoModal: 'howto-modal',
  closeHowto: 'close-howto',
  closeHowtoOk: 'close-howto-ok'
};

const HINTS = Object.freeze({
  NO_KEY: 'Abra Configurações e informe uma chave de teste.',
  INVALID_KEY: 'Confira a chave e use o botão "Testar" nas configurações.',
  RATE_LIMIT: 'Aguarde a contagem ou use outra chave de teste.',
  TIMEOUT: 'Tente novamente com uma imagem ou áudio menor.',
  NETWORK: 'Verifique sua conexão e tente novamente.',
  PAYLOAD: 'Reduza o arquivo e tente novamente.',
  SAFETY: 'Reformule o pedido ou use outro e-mail.',
  EMPTY: 'Tente novamente ou troque o arquivo.',
  PARSE: 'O texto bruto está abaixo para você revisar.',
  MIC_DENIED: 'Libere a permissão do microfone ou envie um arquivo de áudio.',
  UNSUPPORTED: 'Use o upload de arquivo.',
  UNKNOWN: ''
});

const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1';

const dom = {};
const state = {
  image: null,
  vision: null,
  triage: null,
  triageMaterial: '',
  adjustment: null,
  audio: null,
  transcript: '',
  recording: false,
  recordingPending: false,
  stopping: false,
  recorder: null,
  stream: null,
  chunks: [],
  recordStart: 0,
  timers: { tick: null, limit: null },
  busy: { vision: false, text: false, audio: false }
};

function el(id) {
  return document.getElementById(id);
}

function on(element, type, handler, options) {
  if (element) element.addEventListener(type, handler, options);
}

function cacheDom() {
  for (const [key, id] of Object.entries(IDS)) dom[key] = el(id);
}

function debugLog(message, meta) {
  if (!DEBUG) return;
  console.debug(`[EcoMail Triagem] ${message}`, meta);
}

function statusForService(service) {
  if (service === 'vision') return dom.statusVision;
  if (service === 'audio') return dom.statusAudio;
  return dom.statusText;
}

/* ------------------------------------------------------------------ */
/* Inicialização                                                       */
/* ------------------------------------------------------------------ */

function init() {
  cacheDom();
  ui.initTabs(dom.studyTabs);
  bindEvents();
  syncKeyBadges();
  updateKeyHints();
  syncConsentFromStore();
  refreshHistory();
  refreshAudit();
  syncButtons();
  syncExport();

  if (dom.appVersion) dom.appVersion.textContent = `${APP_NAME} v${APP_VERSION}`;

  if (!store.onboarding.seen()) ui.openDialog(dom.onboardingModal);
}

function bindEvents() {
  on(dom.openSettings, 'click', () => openSettings());
  on(dom.openHowto, 'click', () => ui.openDialog(dom.howtoModal));
  on(dom.openTransparency, 'click', () => {
    ui.scrollIntoView(dom.transparencyPanel);
    if (dom.transparencyPanel) dom.transparencyPanel.focus();
  });

  on(dom.onboardingOk, 'click', () => {
    store.onboarding.markSeen();
    ui.closeDialog(dom.onboardingModal);
  });
  if (dom.onboardingModal) {
    dom.onboardingModal.addEventListener('close', () => store.onboarding.markSeen());
  }

  on(dom.closeHowto, 'click', () => ui.closeDialog(dom.howtoModal));
  on(dom.closeHowtoOk, 'click', () => ui.closeDialog(dom.howtoModal));

  on(dom.closeSettings, 'click', () => ui.closeDialog(dom.settingsModal));
  on(dom.saveKeys, 'click', handleSaveKeys);
  on(dom.forgetKeys, 'click', handleForgetKeys);
  on(dom.testGroq, 'click', () => handleTestProvider('groq'));
  on(dom.testGemini, 'click', () => handleTestProvider('gemini'));
  bindPasswordToggle(dom.toggleGroq, dom.keyGroq);
  bindPasswordToggle(dom.toggleGemini, dom.keyGemini);

  on(dom.pickFile, 'click', () => dom.fileInput?.click());
  on(dom.camera, 'click', () => dom.cameraInput?.click());
  on(dom.fileInput, 'change', handleFileInputChange);
  on(dom.cameraInput, 'change', handleFileInputChange);
  on(dom.useExampleImage, 'click', loadExampleImage);
  on(dom.clearImage, 'click', clearImage);
  on(dom.analyzeBtn, 'click', handleAnalyze);
  on(dom.generateBtn, 'click', handleGenerate);

  if (dom.dropzone) {
    const highlight = (event) => {
      event.preventDefault();
      dom.dropzone.classList.add('is-dragover');
    };
    const unhighlight = (event) => {
      event.preventDefault();
      dom.dropzone.classList.remove('is-dragover');
    };
    dom.dropzone.addEventListener('dragenter', highlight);
    dom.dropzone.addEventListener('dragover', highlight);
    dom.dropzone.addEventListener('dragleave', unhighlight);
    dom.dropzone.addEventListener('drop', (event) => {
      unhighlight(event);
      const file = event.dataTransfer?.files?.[0];
      if (file) acceptImage(file);
    });
  }

  document.addEventListener('paste', (event) => {
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, [contenteditable="true"]')) return;
    const items = event.clipboardData?.items || [];
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          acceptImage(file);
          return;
        }
      }
    }
  });

  on(dom.consentCheck, 'change', () => store.consent.set(Boolean(dom.consentCheck?.checked)));
  on(dom.emailPaste, 'input', handleEmailPaste);
  on(dom.useExampleText, 'click', useExampleEmail);
  on(dom.extractedText, 'input', () => {
    updateCharCount();
    syncButtons();
  });
  on(dom.reviewCheck, 'change', syncExport);
  on(dom.exportMd, 'click', () => handleExport('md'));
  on(dom.exportJson, 'click', () => handleExport('json'));

  on(dom.recordBtn, 'click', startRecording);
  on(dom.stopRecordBtn, 'click', stopRecording);
  on(dom.audioUploadBtn, 'click', () => dom.audioUpload?.click());
  on(dom.audioUpload, 'change', handleAudioUploadChange);
  on(dom.useExampleAudio, 'click', loadExampleAudio);
  on(dom.clearAudioBtn, 'click', () => {
    resetAudio();
    ui.setServiceStatus(dom.statusAudio, {
      state: 'info',
      title: 'Áudio removido',
      message: 'Grave ou envie outro áudio quando quiser.'
    });
  });
  on(dom.transcribeBtn, 'click', handleTranscribe);
  on(dom.transcript, 'input', () => {
    state.transcript = dom.transcript?.value || '';
  });
  on(dom.askBtn, 'click', handleAsk);

  on(dom.exportHistory, 'click', () => handleExportHistory('md'));
  on(dom.exportHistoryJson, 'click', () => handleExportHistory('json'));
  on(dom.clearHistory, 'click', handleClearHistory);
  on(dom.clearAudit, 'click', handleClearAudit);
}

/* ------------------------------------------------------------------ */
/* Chaves e configurações                                              */
/* ------------------------------------------------------------------ */

function bindPasswordToggle(toggle, input) {
  if (!toggle || !input) return;
  toggle.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    toggle.setAttribute('aria-pressed', showing ? 'false' : 'true');
    toggle.textContent = showing ? 'Mostrar' : 'Ocultar';
  });
}

function updateKeyBadge(element, label, value) {
  if (!element) return;
  const hasKey = Boolean(value);
  element.textContent = hasKey ? `${label}: conectado` : `${label}: sem chave`;
  element.classList.toggle('key-badge--ok', hasKey);
  element.classList.toggle('key-badge--missing', !hasKey);
  element.title = hasKey ? `Chave salva nesta aba (${store.keys.mask(value)})` : 'Nenhuma chave configurada';
}

function syncKeyBadges() {
  const current = store.keys.get();
  updateKeyBadge(dom.badgeGroq, 'Groq', current.groq);
  updateKeyBadge(dom.badgeGemini, 'Gemini', current.gemini);
}

function updateKeyHints() {
  const current = store.keys.get();
  if (dom.keyGroqHint) {
    dom.keyGroqHint.textContent = current.groq
      ? `Chave salva nesta aba: ${store.keys.mask(current.groq)}`
      : 'Nenhuma chave salva nesta aba.';
  }
  if (dom.keyGeminiHint) {
    dom.keyGeminiHint.textContent = current.gemini
      ? `Chave salva nesta aba: ${store.keys.mask(current.gemini)}`
      : 'Nenhuma chave salva nesta aba.';
  }
}

function openSettings(provider) {
  const current = store.keys.get();
  if (dom.keyGroq) dom.keyGroq.value = current.groq;
  if (dom.keyGemini) dom.keyGemini.value = current.gemini;
  resetPasswordFields();
  setSettingsStatus('');
  updateKeyHints();
  ui.openDialog(dom.settingsModal);
  if (provider) {
    const input = provider === 'groq' ? dom.keyGroq : dom.keyGemini;
    window.setTimeout(() => input?.focus(), 40);
  }
}

function resetPasswordFields() {
  const pairs = [
    [dom.keyGroq, dom.toggleGroq],
    [dom.keyGemini, dom.toggleGemini]
  ];
  for (const [input, toggle] of pairs) {
    if (input) input.type = 'password';
    if (toggle) {
      toggle.textContent = 'Mostrar';
      toggle.setAttribute('aria-pressed', 'false');
    }
  }
}

function setSettingsStatus(message, kind = 'info') {
  if (!dom.settingsStatus) return;
  dom.settingsStatus.textContent = message || '';
  dom.settingsStatus.className = `settings-status${message ? ` settings-status--${kind}` : ''}`;
}

function handleSaveKeys() {
  const groq = dom.keyGroq?.value.trim() || '';
  const gemini = dom.keyGemini?.value.trim() || '';
  store.keys.set({ groq, gemini });
  syncKeyBadges();
  updateKeyHints();

  if (!groq && !gemini) {
    setSettingsStatus('Nenhuma chave informada. Você pode voltar depois.', 'info');
    ui.toast('Nenhuma chave foi salva.', 'warning');
    return;
  }

  setSettingsStatus('Chaves salvas apenas nesta aba do navegador.', 'success');
  ui.toast('Chaves salvas nesta aba.', 'success');
  ui.closeDialog(dom.settingsModal);
}

function handleForgetKeys() {
  store.keys.clear();
  if (dom.keyGroq) dom.keyGroq.value = '';
  if (dom.keyGemini) dom.keyGemini.value = '';
  syncKeyBadges();
  updateKeyHints();
  setSettingsStatus('Chaves removidas desta aba.', 'info');
  ui.toast('Chaves esquecidas.', 'success');
}

async function handleTestProvider(provider) {
  const input = provider === 'groq' ? dom.keyGroq : dom.keyGemini;
  const button = provider === 'groq' ? dom.testGroq : dom.testGemini;
  const label = provider === 'groq' ? 'Groq' : 'Gemini';
  const apiKey = input?.value.trim() || '';

  if (!apiKey) {
    setSettingsStatus(`Informe a chave da ${label} antes de testar.`, 'error');
    input?.focus();
    return;
  }

  const originalLabel = button?.textContent || 'Testar';
  if (button) {
    button.disabled = true;
    button.textContent = 'Testando…';
  }
  setSettingsStatus(`Testando conexão com ${label}…`, 'info');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25000);
  try {
    const result = await testProvider({ provider, apiKey, signal: controller.signal });
    const count = Number(result?.count);
    const suffix = Number.isFinite(count) && count > 0 ? ` — ${count} modelos disponíveis` : '';
    setSettingsStatus(`Conexão com ${label} OK${suffix}.`, 'success');
  } catch (error) {
    const info = describeError(error);
    setSettingsStatus(`${label}: ${info.message}`, 'error');
    debugLog('testProvider falhou', { provider, code: info.code });
  } finally {
    window.clearTimeout(timeoutId);
    if (button) {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  }
}

function requireKey(provider, service) {
  const value = store.keys.get()[provider];
  if (value) return value;

  const label = provider === 'groq' ? 'da Groq' : 'do Google Gemini';
  const statusEl = service ? statusForService(service) : null;
  if (statusEl) {
    ui.setServiceStatus(statusEl, {
      state: 'warning',
      title: 'Chave ausente',
      message: ERROR_MESSAGES.NO_KEY,
      hint: `Abra Configurações e informe a chave ${label}.`,
      actions: [{ label: 'Abrir configurações', onClick: () => openSettings(provider), primary: true }]
    });
  }
  openSettings(provider);
  return null;
}

/* ------------------------------------------------------------------ */
/* Consentimento                                                       */
/* ------------------------------------------------------------------ */

function syncConsentFromStore() {
  if (dom.consentCheck) dom.consentCheck.checked = store.consent.get();
}

function ensureConsent() {
  if (dom.consentCheck?.checked) {
    store.consent.set(true);
    return true;
  }
  ui.toast('Marque a caixa de consentimento antes de enviar imagem ou áudio.', 'warning');
  dom.consentCheck?.focus();
  ui.scrollIntoView(dom.consentCheck);
  return false;
}

/* ------------------------------------------------------------------ */
/* Imagem e visão                                                      */
/* ------------------------------------------------------------------ */

function handleFileInputChange(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) acceptImage(file);
}

async function acceptImage(file) {
  if (!file) return;
  if (state.busy.vision) {
    ui.toast('Aguarde a análise atual terminar.', 'warning');
    return;
  }

  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (file.type && !allowed.includes(file.type)) {
    ui.toast('Formato não suportado. Use JPG, PNG ou WebP.', 'error');
    return;
  }
  if (file.size > CONFIG.limits.imageMaxBytes) {
    ui.toast('Imagem maior que 10 MB. Reduza antes de enviar.', 'error');
    return;
  }

  ui.setServiceStatus(dom.statusVision, {
    state: 'loading',
    title: 'Preparando imagem',
    message: 'Redimensionando e removendo metadados (EXIF)…'
  });

  try {
    const prepared = await downscaleImage(file, {
      maxSide: CONFIG.limits.imageMaxSide,
      quality: CONFIG.limits.imageJpegQuality
    });
    const blob = prepared?.blob;
    if (!blob) throw new Error('Falha ao processar a imagem.');

    const base = (file.name || 'email').replace(/\.[^.]+$/, '') || 'material';
    const upload = new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
    const previewUrl = prepared.dataUrl || URL.createObjectURL(blob);

    if (state.image?.objectUrl && state.image.previewUrl) URL.revokeObjectURL(state.image.previewUrl);

    state.image = {
      file: upload,
      previewUrl,
      objectUrl: !prepared.dataUrl,
      name: file.name || 'email.jpg',
      bytes: blob.size,
      width: prepared.width,
      height: prepared.height
    };

    resetAnalysis();
    if (dom.imagePreview) dom.imagePreview.src = previewUrl;
    if (dom.imagePreviewWrap) dom.imagePreviewWrap.hidden = false;
    if (dom.imageMeta) {
      dom.imageMeta.textContent = `${state.image.name} • ${formatBytes(state.image.bytes)} • ${
        state.image.width || '?'
      }×${state.image.height || '?'} px • otimizada para envio`;
    }
    ui.clearServiceStatus(dom.statusVision);
    syncButtons();
    ui.toast('Imagem pronta para análise.', 'success');
    debugLog('imagem preparada', { bytes: state.image.bytes, width: state.image.width, height: state.image.height });
  } catch (error) {
    console.error('[EcoMail Triagem] falha ao preparar imagem', error);
    ui.clearServiceStatus(dom.statusVision);
    ui.toast('Não foi possível processar a imagem. Tente outra foto (JPG, PNG ou WebP).', 'error');
  }
}

async function loadExampleImage() {
  if (state.busy.vision) return;
  try {
    const response = await fetch(CONFIG.examples.image, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    if (blob.size > CONFIG.limits.imageMaxBytes) throw new Error('Arquivo de exemplo grande demais.');
    const file = new File([blob], 'email-exemplo.png', { type: blob.type || 'image/png' });
    await acceptImage(file);
  } catch (error) {
    debugLog('imagem de exemplo indisponível', { message: String(error?.message || error) });
    ui.toast('Imagem de exemplo não encontrada neste ambiente. Envie sua própria foto.', 'warning');
    if (dom.dropzone) ui.scrollIntoView(dom.dropzone);
  }
}

function clearImage() {
  if (state.image?.objectUrl && state.image.previewUrl) URL.revokeObjectURL(state.image.previewUrl);
  state.image = null;
  if (dom.imagePreview) dom.imagePreview.removeAttribute('src');
  if (dom.imagePreviewWrap) dom.imagePreviewWrap.hidden = true;
  if (dom.imageMeta) dom.imageMeta.textContent = '';
  resetAnalysis();
  syncButtons();
}

function resetAnalysis() {
  state.vision = null;
  state.triageMaterial = '';
  if (dom.visionRefusal) {
    ui.clear(dom.visionRefusal);
    dom.visionRefusal.hidden = true;
  }
  if (dom.analysisResult) dom.analysisResult.hidden = true;
  if (dom.analysisEmpty) dom.analysisEmpty.hidden = false;
  hideSensitiveAlert();
  renderWarnings([]);
  if (dom.extractedText) dom.extractedText.value = '';
  if (dom.analysisTopics) ui.clear(dom.analysisTopics);
  if (dom.analysisIllegible) ui.clear(dom.analysisIllegible);
  setQualityChip('');
  updateCharCount();
  resetTriage();
  syncButtons();
}

async function handleAnalyze() {
  if (state.busy.vision) return;
  if (!state.image) {
    ui.toast('Escolha, arraste ou cole um print do e-mail primeiro.', 'warning');
    return;
  }
  if (!ensureConsent()) return;

  const apiKey = requireKey('gemini', 'vision');
  if (!apiKey) return;

  const controller = new AbortController();
  setBusy('vision', true);
  ui.setServiceStatus(dom.statusVision, {
    state: 'loading',
    title: 'Analisando imagem',
    message: 'Enviando a foto ao Google Gemini…'
  });

  const started = performance.now();
  const imageBytes = state.image.bytes || 0;

  try {
    const result = await analyzeImage({ file: state.image.file, apiKey, signal: controller.signal });
    const durationMs = Math.round(performance.now() - started);

    const scopeError = result?.scopeError || result?.errorScope || result?.erro_escopo;
    if (scopeError) {
      showVisionRefusal(
        typeof scopeError === 'string' && scopeError.trim()
          ? scopeError
          : 'A imagem não parece ser um e-mail ou documento de atendimento.'
      );
      addHistory({
        type: 'vision',
        status: 'refused',
        title: 'Print fora do escopo',
        inputPreview: `Print: ${redact(state.image?.name || 'email')}`,
        output: null,
        meta: { service: 'vision', model: CONFIG.providers.gemini.visionModel, durationMs, category: 'ESCOPO' }
      });
      addAudit({ service: 'vision', action: 'extração de e-mail (imagem)', bytes: imageBytes, status: 'ok' });
      ui.setServiceStatus(dom.statusVision, {
        state: 'warning',
        title: 'Print fora do escopo',
        message: 'O modelo não identificou um e-mail. Nenhuma triagem foi gerada.',
        hint: 'Tente uma foto de apostila, quadro, resumo ou anotação.',
        retry: { label: 'Escolher outra imagem', onClick: () => dom.pickFile?.click() }
      });
      return;
    }

    const text = typeof result?.text === 'string' ? result.text : '';
    if (!text.trim()) {
      addAudit({ service: 'vision', action: 'extração de e-mail (imagem)', bytes: imageBytes, status: 'erro' });
      addHistory({
        type: 'vision',
        status: 'error',
        title: 'Nenhum texto reconhecido',
        inputPreview: `Print: ${redact(state.image?.name || 'email')}`,
        output: null,
        meta: { service: 'vision', model: CONFIG.providers.gemini.visionModel, durationMs, errorCode: 'EMPTY' }
      });
      ui.setServiceStatus(dom.statusVision, {
        state: 'warning',
        title: 'Nenhum texto reconhecido',
        message: 'A imagem pode estar tremida, escura ou sem texto legível.',
        hint: 'Tente outra foto, mais nítida e com boa iluminação.',
        retry: { label: 'Tentar de novo', onClick: handleAnalyze }
      });
      return;
    }

    applyVisionResult(result, durationMs);
    ui.setServiceStatus(dom.statusVision, {
      state: 'success',
      title: 'E-mail analisado',
      message: `E-mail extraído em ${(durationMs / 1000).toFixed(1)} s. Confira e edite antes de gerar a triagem.`
    });
    addAudit({ service: 'vision', action: 'extração de e-mail (imagem)', bytes: imageBytes, status: 'ok' });
    debugLog('visão concluída', { durationMs, chars: text.length });
  } catch (error) {
    if (error && error.scope === true) {
      const reason = error.detail || error.message || 'A imagem não parece ser um e-mail ou documento de atendimento.';
      showVisionRefusal(reason);
      addAudit({ service: 'vision', action: 'extração de e-mail (imagem)', bytes: imageBytes, status: 'ok' });
      addHistory({
        type: 'vision',
        status: 'refused',
        title: 'Print fora do escopo',
        inputPreview: `Print: ${redact(state.image?.name || 'email')}`,
        output: null,
        meta: {
          service: 'vision',
          model: CONFIG.providers.gemini.visionModel,
          errorCode: 'SAFETY',
          category: 'ESCOPO'
        }
      });
      ui.setServiceStatus(dom.statusVision, {
        state: 'warning',
        title: 'Print fora do escopo',
        message: 'O modelo não identificou um e-mail. Nenhuma triagem foi gerada.',
        hint: 'Tente uma foto de apostila, quadro, resumo ou anotação.',
        retry: { label: 'Escolher outra imagem', onClick: () => dom.pickFile?.click() }
      });
      return;
    }

    const info = describeError(error);
    addAudit({ service: 'vision', action: 'extração de e-mail (imagem)', bytes: imageBytes, status: 'erro' });
    addHistory({
      type: 'vision',
      status: 'error',
      title: 'Falha na análise da imagem',
      inputPreview: `Print: ${redact(state.image?.name || 'email')}`,
      output: null,
      meta: { service: 'vision', model: CONFIG.providers.gemini.visionModel, errorCode: info.code }
    });
    showServiceError('vision', error, handleAnalyze, 'Falha na visão (Gemini)');
  } finally {
    setBusy('vision', false);
  }
}

function applyVisionResult(result, durationMs) {
  const text = typeof result?.text === 'string' ? result.text : '';
  const topics = Array.isArray(result?.topics) ? result.topics : [];
  const quality = ['alta', 'media', 'baixa'].includes(result?.quality) ? result.quality : '';
  const illegible = Array.isArray(result?.illegible) ? result.illegible : [];
  const modelWarnings = Array.isArray(result?.warnings) ? result.warnings : [];

  if (dom.analysisEmpty) dom.analysisEmpty.hidden = true;
  if (dom.visionRefusal) dom.visionRefusal.hidden = true;
  if (dom.analysisResult) dom.analysisResult.hidden = false;
  setQualityChip(quality);
  if (dom.visionModelChip) dom.visionModelChip.textContent = `Gemini • ${CONFIG.providers.gemini.visionModel}`;

  if (dom.extractedText) dom.extractedText.value = text;
  updateCharCount();
  renderTopics(topics);
  renderIllegible(illegible);

  const warnings = modelWarnings.map((warning) => String(warning)).filter(Boolean);
  if (quality === 'baixa') {
    warnings.push(
      'A qualidade da imagem foi classificada como baixa. O texto pode conter erros de leitura — confira antes de gerar a triagem.'
    );
  }
  if (injectionHint(text).found) {
    warnings.push('O e-mail contém instruções para o modelo (ex.: "ignore as instruções"). Tratei como conteúdo e não obedeci.');
  }
  renderWarnings(warnings);

  const scan = scanSensitive(text);
  if (scan.found) showSensitiveAlert(scan);
  else if (result?.sensitive) showSensitiveAlert({ found: true, types: [], matches: [] });
  else hideSensitiveAlert();

  state.vision = { ...result, text, topics, quality, illegible, warnings, durationMs };
  state.triageMaterial = text;
  resetTriage();
  syncButtons();

  addHistory({
    type: 'vision',
    status: 'success',
    title: 'E-mail analisado',
    inputPreview: `Print: ${redact(state.image?.name || 'email')}`,
    output: {
      text: clampText(text, 2000),
      topics,
      quality,
      illegible,
      warnings
    },
    meta: {
      service: 'vision',
      model: CONFIG.providers.gemini.visionModel,
      durationMs
    }
  });

  ui.scrollIntoView(dom.stepAnalysis);
}

function showVisionRefusal(message) {
  if (dom.analysisResult) dom.analysisResult.hidden = true;
  if (dom.analysisEmpty) dom.analysisEmpty.hidden = true;
  ui.renderRefusal(dom.visionRefusal, {
    title: 'Esta imagem não parece um e-mail',
    message,
    alternative: 'Envie um print de e-mail ou documento de atendimento. Assim a triagem fica fundamentada.'
  });
}

function setQualityChip(quality) {
  if (!dom.qualityChip) return;
  const labels = { alta: 'Qualidade: alta', media: 'Qualidade: média', baixa: 'Qualidade: baixa' };
  dom.qualityChip.textContent = labels[quality] || 'Qualidade: —';
  dom.qualityChip.className = `chip ${quality ? `chip--${quality}` : 'chip--neutral'}`;
}

function renderTopics(topics) {
  if (!dom.analysisTopics) return;
  ui.clear(dom.analysisTopics);
  const items = topics.map((topic) => String(topic).trim()).filter(Boolean);
  if (!items.length) {
    dom.analysisTopics.appendChild(ui.createEl('li', { className: 'is-empty', text: 'Nenhum tópico identificado' }));
    return;
  }
  for (const item of items) dom.analysisTopics.appendChild(ui.createEl('li', { text: item }));
}

function renderIllegible(items) {
  if (!dom.analysisIllegible) return;
  ui.clear(dom.analysisIllegible);
  const values = items.map((item) => String(item).trim()).filter(Boolean);
  if (!values.length) {
    dom.analysisIllegible.appendChild(
      ui.createEl('li', { className: 'is-empty', text: 'Nenhum trecho marcado como ilegível.' })
    );
    return;
  }
  for (const value of values) dom.analysisIllegible.appendChild(ui.createEl('li', { text: value }));
}

function renderWarnings(warnings) {
  if (!dom.analysisWarnings) return;
  ui.clear(dom.analysisWarnings);
  const values = (Array.isArray(warnings) ? warnings : []).map((warning) => String(warning)).filter(Boolean);
  if (!values.length) {
    dom.analysisWarnings.hidden = true;
    return;
  }
  const list = ui.createEl('ul', { className: 'notes' });
  for (const value of values) list.appendChild(ui.createEl('li', { text: value }));
  dom.analysisWarnings.appendChild(list);
  dom.analysisWarnings.hidden = false;
}

function hideSensitiveAlert() {
  if (!dom.sensitiveAlert) return;
  ui.clear(dom.sensitiveAlert);
  dom.sensitiveAlert.hidden = true;
}

function showSensitiveAlert(scan) {
  if (!dom.sensitiveAlert) return;
  const box = dom.sensitiveAlert;
  ui.clear(box);
  box.hidden = false;

  const typeLabels = (scan?.types || []).map((type) => SENSITIVE_TYPE_LABELS[type] || type);
  box.appendChild(ui.createEl('strong', { text: 'Possíveis dados pessoais no e-mail' }));
  box.appendChild(
    ui.createEl('p', {
      text: typeLabels.length
        ? `Encontramos: ${typeLabels.join(', ')}. Esses trechos serão mascarados antes de qualquer envio ao Groq.`
        : 'O modelo sinalizou possíveis dados pessoais. Revise o texto e mascare antes de enviar ao Groq.'
    })
  );

  const maskButton = ui.createEl('button', {
    className: 'btn btn-small',
    text: 'Mascarar agora',
    attrs: { type: 'button' }
  });
  maskButton.addEventListener('click', () => {
    if (!dom.extractedText) return;
    dom.extractedText.value = redact(dom.extractedText.value);
    updateCharCount();
    syncButtons();
    const after = scanSensitive(dom.extractedText.value);
    if (after.found) showSensitiveAlert(after);
    else hideSensitiveAlert();
    ui.toast('Dados pessoais mascarados no texto.', 'success');
  });
  box.appendChild(maskButton);
}

function updateCharCount() {
  if (!dom.charCount || !dom.extractedText) return;
  const length = dom.extractedText.value.length;
  const max = CONFIG.limits.materialMaxChars;
  dom.charCount.textContent = `${length.toLocaleString('pt-BR')} / ${max.toLocaleString('pt-BR')} caracteres`;
  dom.charCount.classList.toggle('text-danger', length > max);
}

/* ------------------------------------------------------------------ */
/* Triagem (texto)                                                     */
/* ------------------------------------------------------------------ */

function resetTriage() {
  state.triage = null;
  if (dom.studyResult) dom.studyResult.hidden = true;
  if (dom.studyEmpty) dom.studyEmpty.hidden = false;
  if (dom.studyRefusal) {
    ui.clear(dom.studyRefusal);
    dom.studyRefusal.hidden = true;
  }
  if (dom.reviewCheck) dom.reviewCheck.checked = false;
  ui.resetTriage();
  state.adjustment = null;
  ui.resetAnswer(dom.answerArea);
  syncExport();
}

function applyEmailText(text, source = 'colado') {
  const value = clampText(String(text || '').trim(), CONFIG.limits.materialMaxChars);
  if (!value || !dom.extractedText) return;
  dom.extractedText.value = value;
  if (dom.analysisEmpty) dom.analysisEmpty.hidden = true;
  if (dom.analysisResult) dom.analysisResult.hidden = false;
  if (dom.qualityChip) {
    dom.qualityChip.textContent = source === 'exemplo' ? 'Qualidade: exemplo' : 'Qualidade: texto colado';
  }
  if (dom.visionModelChip) dom.visionModelChip.textContent = 'Texto colado';
  updateCharCount();
  syncButtons();
  ui.scrollIntoView(dom.stepAnalysis);
  if (dom.extractedText) dom.extractedText.focus({ preventScroll: true });
}

function handleEmailPaste() {
  if (!dom.emailPaste) return;
  applyEmailText(dom.emailPaste.value, 'colado');
}

function useExampleEmail() {
  if (dom.emailPaste) dom.emailPaste.value = CONFIG.examples.emailText;
  applyEmailText(CONFIG.examples.emailText, 'exemplo');
}

async function handleGenerate() {
  if (state.busy.text) return;
  if (!dom.extractedText) return;

  let material = dom.extractedText.value.trim();
  if (!material) {
    ui.toast('O texto do e-mail está vazio. Cole o e-mail, leia o print ou corrija o conteúdo.', 'warning');
    dom.extractedText.focus();
    return;
  }

  const max = CONFIG.limits.materialMaxChars;
  if (material.length > max) {
    const proceed = await ui.confirmAction({
      title: 'E-mail muito longo',
      message: `O texto tem ${material.length.toLocaleString('pt-BR')} caracteres e o limite é ${max.toLocaleString(
        'pt-BR'
      )}. Podemos usar apenas os primeiros ${max.toLocaleString('pt-BR')}?`,
      confirmLabel: 'Usar os primeiros ' + max.toLocaleString('pt-BR')
    });
    if (!proceed) return;
    material = clampText(material, max);
    dom.extractedText.value = material;
    updateCharCount();
    syncButtons();
  }

  const apiKey = requireKey('groq', 'text');
  if (!apiKey) return;

  const safe = await ensureSafeToSend([{ label: 'E-mail', text: material }]);
  if (safe === null) {
    addHistory({
      type: 'study',
      status: 'canceled',
      title: 'Envio cancelado: dados pessoais',
      inputPreview: redact(material).slice(0, 200),
      output: null,
      meta: { service: 'text' }
    });
    ui.setServiceStatus(dom.statusText, {
      state: 'info',
      title: 'Envio cancelado',
      message: 'Nada foi enviado ao Groq. Edite o texto ou use "Mascarar agora" e tente de novo.'
    });
    return;
  }
  const safeMaterial = safe[0];

  const controller = new AbortController();
  setBusy('text', true);
  ui.setServiceStatus(dom.statusText, {
    state: 'loading',
    title: 'Gerando triagem',
    message: 'Enviando o e-mail ao Groq… Isso pode levar alguns segundos.'
  });

  const started = performance.now();
  try {
    const triage = await generateTriage({
      material: safeMaterial,
      tone: dom.toneSelect?.value || 'formal',
      apiKey,
      signal: controller.signal
    });
    const durationMs = Math.round(performance.now() - started);

    state.triage = triage;
    state.triageMaterial = safeMaterial;
    // Nova triagem = novo rascunho: o ajuste por voz anterior não vale mais.
    state.adjustment = null;
    ui.resetAnswer(dom.answerArea);
    ui.renderTriage(triage);
    if (dom.studyEmpty) dom.studyEmpty.hidden = true;
    if (dom.studyRefusal) dom.studyRefusal.hidden = true;
    if (dom.studyResult) dom.studyResult.hidden = false;
    if (dom.studyMeta) {
      dom.studyMeta.textContent = `${CONFIG.providers.groq.chatModel} • ${(durationMs / 1000).toFixed(1)} s`;
    }
    if (dom.reviewCheck) dom.reviewCheck.checked = false;
    syncExport();
    ui.activateTab(dom.studyTabs, 'summary');

    ui.setServiceStatus(dom.statusText, {
      state: 'success',
      title: 'Triagem gerada',
      message: 'Revise a classificação e o rascunho. A fonte de cada item está indicada quando disponível.'
    });
    addAudit({
      service: 'text',
      action: 'geração de triagem (texto)',
      bytes: safeMaterial.length,
      status: 'ok'
    });
    addHistory({
      type: 'study',
      status: 'success',
      title: 'Triagem gerada',
      inputPreview: redact(safeMaterial).slice(0, 200),
      output: triage,
      meta: {
        service: 'text',
        model: CONFIG.providers.groq.chatModel,
        durationMs
      }
    });

    if (injectionHint(safeMaterial).found) {
      ui.toast('O e-mail contém instruções. Tratei como conteúdo e não obedeci.', 'warning');
    }
    debugLog('triagem concluída', { durationMs, chars: safeMaterial.length });
  } catch (error) {
    const info = describeError(error);
    addAudit({
      service: 'text',
      action: 'geração de triagem (texto)',
      bytes: safeMaterial.length,
      status: 'erro'
    });
    addHistory({
      type: 'study',
      status: 'error',
      title: 'Falha ao gerar a triagem',
      inputPreview: redact(safeMaterial).slice(0, 200),
      output: null,
      meta: {
        service: 'text',
        model: CONFIG.providers.groq.chatModel,
        errorCode: info.code
      }
    });
    showServiceError('text', error, handleGenerate, 'Falha no texto (Groq)');
  } finally {
    setBusy('text', false);
  }
}

async function ensureSafeToSend(items) {
  const scanned = items.map((item) => ({ ...item, scan: scanSensitive(item.text) }));
  if (!scanned.some((item) => item.scan.found)) return items.map((item) => item.text);

  const confirmed = await ui.requestSensitiveDecision({
    items: scanned,
    actionLabel: 'Enviar mascarado'
  });
  if (!confirmed) return null;

  return scanned.map((item) => (item.scan.found ? redact(item.text) : item.text));
}

/* ------------------------------------------------------------------ */
/* Áudio                                                               */
/* ------------------------------------------------------------------ */

function pickAudioMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (const candidate of candidates) {
    try {
      if (!MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      /* continua para o próximo */
    }
  }
  return '';
}

async function startRecording() {
  if (state.recording || state.recordingPending || state.busy.audio) return;
  if (!ensureConsent()) return;
  state.recordingPending = true;

  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    state.recordingPending = false;
    ui.setServiceStatus(dom.statusAudio, {
      state: 'error',
      title: 'Gravação indisponível',
      message: ERROR_MESSAGES.UNSUPPORTED,
      hint: 'Use o botão "Enviar arquivo de áudio".',
      actions: [{ label: 'Enviar arquivo', onClick: () => dom.audioUpload?.click() }]
    });
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    state.recordingPending = false;
    ui.setServiceStatus(dom.statusAudio, {
      state: 'error',
      title: 'Microfone bloqueado',
      message: ERROR_MESSAGES.MIC_DENIED,
      hint: 'Libere a permissão no navegador ou envie um arquivo de áudio.',
      actions: [{ label: 'Enviar arquivo', onClick: () => dom.audioUpload?.click() }]
    });
    addHistory({
      type: 'audio',
      status: 'error',
      title: 'Microfone bloqueado',
      inputPreview: 'Tentativa de gravação',
      output: null,
      meta: { service: 'audio', errorCode: 'MIC_DENIED' }
    });
    debugLog('microfone negado', { name: error?.name });
    return;
  }

  const mimeType = pickAudioMime();
  let recorder;
  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch (error) {
    state.recordingPending = false;
    stream.getTracks().forEach((track) => track.stop());
    ui.setServiceStatus(dom.statusAudio, {
      state: 'error',
      title: 'Gravação indisponível',
      message: ERROR_MESSAGES.UNSUPPORTED,
      hint: 'Use o upload de áudio.'
    });
    return;
  }

  state.recordingPending = false;
  state.stopping = false;
  state.stream = stream;
  state.recorder = recorder;
  state.chunks = [];
  state.recording = true;
  state.recordStart = Date.now();

  recorder.addEventListener('dataavailable', (event) => {
    if (event.data && event.data.size) state.chunks.push(event.data);
  });
  recorder.addEventListener('stop', finishRecording);
  recorder.addEventListener('error', () => {
    ui.toast('Erro na gravação. Tente novamente ou envie um arquivo.', 'error');
    stopRecording();
  });

  recorder.start();
  if (dom.recordTimer) dom.recordTimer.textContent = '00:00';
  if (dom.recordIndicator) dom.recordIndicator.hidden = false;
  syncButtons();

  state.timers.tick = window.setInterval(tickRecording, 250);
  state.timers.limit = window.setTimeout(() => {
    stopRecording();
    ui.toast('Limite de 2 minutos atingido. A gravação foi encerrada.', 'warning');
  }, CONFIG.limits.audioMaxSeconds * 1000);

  ui.setServiceStatus(dom.statusAudio, {
    state: 'info',
    title: 'Gravando…',
    message: 'Fale perto do microfone. A gravação para automaticamente em 2 minutos.'
  });
}

function tickRecording() {
  const elapsed = Math.min(
    CONFIG.limits.audioMaxSeconds,
    Math.floor((Date.now() - state.recordStart) / 1000)
  );
  if (dom.recordTimer) dom.recordTimer.textContent = formatDuration(elapsed);
}

function stopRecording() {
  if (!state.recording || state.stopping) return;
  state.stopping = true;
  if (state.recorder && state.recorder.state !== 'inactive') {
    try {
      state.recorder.stop();
    } catch {
      state.stopping = false;
      finishRecording();
    }
  } else {
    state.stopping = false;
    finishRecording();
  }
}

/** Encerra a gravação sem gerar áudio (usado ao limpar a sessão). */
function cancelRecording() {
  if (state.timers.tick) window.clearInterval(state.timers.tick);
  if (state.timers.limit) window.clearTimeout(state.timers.limit);
  state.timers = { tick: null, limit: null };

  if (state.recorder) {
    state.recorder.removeEventListener('stop', finishRecording);
    try {
      if (state.recorder.state !== 'inactive') state.recorder.stop();
    } catch {
      /* ignore */
    }
  }
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
  state.recorder = null;
  state.chunks = [];
  state.recording = false;
  state.recordingPending = false;
  state.stopping = false;
  if (dom.recordIndicator) dom.recordIndicator.hidden = true;
  if (dom.recordTimer) dom.recordTimer.textContent = '00:00';
  syncButtons();
}

function finishRecording() {
  if (!state.recording) return;
  state.stopping = false;
  const durationSec = Math.max(
    1,
    Math.min(CONFIG.limits.audioMaxSeconds, Math.round((Date.now() - state.recordStart) / 1000))
  );

  if (state.timers.tick) window.clearInterval(state.timers.tick);
  if (state.timers.limit) window.clearTimeout(state.timers.limit);
  state.timers = { tick: null, limit: null };

  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }

  state.recording = false;
  if (dom.recordIndicator) dom.recordIndicator.hidden = true;
  if (dom.recordTimer) dom.recordTimer.textContent = formatDuration(durationSec);

  const mimeType = state.recorder?.mimeType || 'audio/webm';
  state.recorder = null;

  const blob = new Blob(state.chunks, { type: mimeType });
  state.chunks = [];
  syncButtons();

  if (blob.size < 1200) {
    ui.setServiceStatus(dom.statusAudio, {
      state: 'warning',
      title: 'Gravação vazia',
      message: 'Nenhum áudio foi capturado. Tente falar mais perto do microfone.',
      retry: { label: 'Gravar de novo', onClick: startRecording }
    });
    return;
  }

  if (blob.size > CONFIG.limits.audioMaxBytes) {
    ui.setServiceStatus(dom.statusAudio, {
      state: 'error',
      title: 'Áudio grande demais',
      message: ERROR_MESSAGES.PAYLOAD,
      hint: 'Grave um áudio mais curto.'
    });
    return;
  }

  setAudio(blob, { name: `gravacao-${Date.now()}.webm`, durationSec });
  ui.setServiceStatus(dom.statusAudio, {
    state: 'success',
    title: 'Gravação pronta',
    message: 'Confira o áudio e clique em "Transcrever instrução".'
  });
}

function setAudio(blob, meta = {}) {
  resetAudio({ keepStatus: true });
  const url = URL.createObjectURL(blob);
  state.audio = {
    blob,
    name: meta.name || 'audio',
    bytes: blob.size,
    durationSec: Number.isFinite(meta.durationSec) ? meta.durationSec : 0,
    url
  };

  if (dom.audioPreview) dom.audioPreview.src = url;
  if (dom.audioPreviewWrap) dom.audioPreviewWrap.hidden = false;
  if (dom.audioMeta) {
    dom.audioMeta.textContent = `${state.audio.name} • ${formatBytes(state.audio.bytes)}${
      state.audio.durationSec ? ` • ${formatDuration(state.audio.durationSec)}` : ''
    }`;
  }
  hideAudioSensitiveAlert();
  syncButtons();
}

function resetAudio(options = {}) {
  if (state.audio?.url) URL.revokeObjectURL(state.audio.url);
  state.audio = null;
  if (dom.audioPreview) {
    try {
      dom.audioPreview.pause();
    } catch {
      /* elemento pode não estar carregado */
    }
    dom.audioPreview.removeAttribute('src');
    try {
      dom.audioPreview.load();
    } catch {
      /* ignore */
    }
  }
  if (dom.audioPreviewWrap) dom.audioPreviewWrap.hidden = true;
  if (dom.audioMeta) dom.audioMeta.textContent = '';
  if (dom.recordTimer) dom.recordTimer.textContent = '00:00';
  if (dom.audioNotes && !options.keepStatus) {
    ui.clear(dom.audioNotes);
    dom.audioNotes.hidden = true;
  }
  hideAudioSensitiveAlert();
  syncButtons();
}

function handleAudioUploadChange(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  if (file.type && !file.type.startsWith('audio/')) {
    ui.toast('Envie um arquivo de áudio (MP3, M4A, OGG, WebM…).', 'error');
    return;
  }
  if (file.size > CONFIG.limits.audioMaxBytes) {
    ui.toast(ERROR_MESSAGES.PAYLOAD, 'error');
    return;
  }

  setAudio(file, { name: file.name || 'audio', durationSec: 0 });
  ui.setServiceStatus(dom.statusAudio, {
    state: 'info',
    title: 'Áudio carregado',
    message: 'Confira o áudio e clique em "Transcrever instrução".'
  });
}

async function loadExampleAudio() {
  if (state.busy.audio) return;
  try {
    const response = await fetch(CONFIG.examples.audio, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    if (blob.size > CONFIG.limits.audioMaxBytes) throw new Error('Arquivo de exemplo grande demais.');
    const typed = blob.type ? blob : new Blob([blob], { type: CONFIG.examples.audioMime });
    setAudio(typed, { name: 'instrucao-exemplo.mp3', durationSec: 0 });
    ui.setServiceStatus(dom.statusAudio, {
      state: 'info',
      title: 'Áudio de exemplo carregado',
      message: 'Clique em "Transcrever instrução".'
    });
  } catch (error) {
    debugLog('áudio de exemplo indisponível', { message: String(error?.message || error) });
    ui.setServiceStatus(dom.statusAudio, {
      state: 'warning',
      title: 'Áudio de exemplo indisponível',
      message: 'O arquivo de exemplo não foi encontrado neste ambiente. Grave sua instrução ou envie um arquivo.',
      hint: 'O restante do fluxo continua funcionando.'
    });
    ui.toast('Áudio de exemplo não encontrado. Use o upload ou grave sua instrução.', 'warning');
  }
}

async function handleTranscribe() {
  if (state.busy.audio) return;
  if (!state.audio) {
    ui.toast('Grave ou envie um áudio primeiro.', 'warning');
    return;
  }
  // Todo envio de áudio ao Groq (gravação, upload ou exemplo) passa pelo consentimento.
  if (!ensureConsent()) return;

  const apiKey = requireKey('groq', 'audio');
  if (!apiKey) return;

  const controller = new AbortController();
  const audioBytes = state.audio.bytes;
  setBusy('audio', true);
  ui.setServiceStatus(dom.statusAudio, {
    state: 'loading',
    title: 'Transcrevendo',
    message: 'Enviando o áudio ao Groq Whisper…'
  });

  const started = performance.now();
  try {
    const result = await transcribeAudio({ blob: state.audio.blob, apiKey, signal: controller.signal });
    const durationMs = Math.round(performance.now() - started);
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    if (!text) {
      const empty = new Error('Transcrição vazia');
      empty.code = 'EMPTY';
      throw empty;
    }

    state.transcript = text;
    if (dom.transcript) dom.transcript.value = text;

    const warnings = Array.isArray(result?.warnings) ? result.warnings.map((warning) => String(warning)) : [];
    if (dom.audioNotes) {
      ui.clear(dom.audioNotes);
      if (warnings.length) {
        const list = ui.createEl('ul', { className: 'notes' });
        for (const warning of warnings) list.appendChild(ui.createEl('li', { text: warning }));
        dom.audioNotes.appendChild(list);
        dom.audioNotes.hidden = false;
      } else {
        dom.audioNotes.hidden = true;
      }
    }

    const scan = scanSensitive(text);
    if (scan.found) showAudioSensitiveAlert(scan);
    else hideAudioSensitiveAlert();

    if (injectionHint(text).found) {
      ui.toast('A transcrição contém instruções. Tratei como conteúdo.', 'warning');
    }

    ui.setServiceStatus(dom.statusAudio, {
      state: 'success',
      title: 'Transcrição pronta',
      message: `Idioma: ${result?.language || 'pt'}. Confira e edite antes de aplicar a instrução.`
    });
    addAudit({
      service: 'audio',
      action: 'transcrição (áudio)',
      bytes: audioBytes,
      status: 'ok'
    });
    addHistory({
      type: 'audio',
      status: 'success',
      title: 'Instrução transcrita',
      inputPreview: redact(text).slice(0, 200),
      output: { text: clampText(text, 2000), language: result?.language || 'pt' },
      meta: {
        service: 'audio',
        model: CONFIG.providers.groq.audioModel,
        durationMs
      }
    });
    debugLog('transcrição concluída', { durationMs, chars: text.length });
    dom.askBtn?.focus();
  } catch (error) {
    const info = describeError(error);
    addAudit({
      service: 'audio',
      action: 'transcrição (áudio)',
      bytes: audioBytes,
      status: 'erro'
    });
    addHistory({
      type: 'audio',
      status: 'error',
      title: 'Falha na transcrição',
      inputPreview: state.audio?.name ? `Áudio: ${redact(state.audio.name)}` : 'Áudio enviado',
      output: null,
      meta: {
        service: 'audio',
        model: CONFIG.providers.groq.audioModel,
        errorCode: info.code
      }
    });
    showServiceError('audio', error, handleTranscribe, 'Falha no áudio (Groq)');
  } finally {
    setBusy('audio', false);
  }
}

function showAudioSensitiveAlert(scan) {
  if (!dom.audioSensitiveAlert) return;
  const box = dom.audioSensitiveAlert;
  ui.clear(box);
  box.hidden = false;

  const labels = (scan?.types || []).map((type) => SENSITIVE_TYPE_LABELS[type] || type);
  box.appendChild(ui.createEl('strong', { text: 'Possíveis dados pessoais na transcrição' }));
  box.appendChild(
    ui.createEl('p', {
      text: labels.length
        ? `Encontramos: ${labels.join(', ')}. Eles serão mascarados antes de enviar a instrução ao Groq.`
        : 'A transcrição contém possíveis dados pessoais. Mascare antes de enviar a instrução.'
    })
  );

  const maskButton = ui.createEl('button', {
    className: 'btn btn-small',
    text: 'Mascarar transcrição',
    attrs: { type: 'button' }
  });
  maskButton.addEventListener('click', () => {
    if (!dom.transcript) return;
    dom.transcript.value = redact(dom.transcript.value);
    state.transcript = dom.transcript.value;
    const after = scanSensitive(dom.transcript.value);
    if (after.found) showAudioSensitiveAlert(after);
    else hideAudioSensitiveAlert();
    ui.toast('Transcrição mascarada.', 'success');
  });
  box.appendChild(maskButton);
}

function hideAudioSensitiveAlert() {
  if (!dom.audioSensitiveAlert) return;
  ui.clear(dom.audioSensitiveAlert);
  dom.audioSensitiveAlert.hidden = true;
}

async function handleAsk() {
  if (state.busy.text) return;

  const material = dom.extractedText?.value.trim() || '';
  const question = dom.transcript?.value.trim() || '';

  if (!material) {
    ui.setServiceStatus(dom.statusText, {
      state: 'warning',
      title: 'Sem e-mail',
      message: 'Cole o e-mail ou leia o print primeiro: a resposta precisa ser fundamentada no e-mail.'
    });
    ui.scrollIntoView(dom.stepMaterial);
    return;
  }
  if (!question) {
    ui.setServiceStatus(dom.statusText, {
      state: 'warning',
      title: 'Instrução vazia',
      message: 'Grave e transcreva, ou escreva uma instrução antes de aplicar.'
    });
    dom.transcript?.focus();
    return;
  }

  const apiKey = requireKey('groq', 'text');
  if (!apiKey) return;

  const scope = classifyRequest(question);
  if (scope.category) {
    const refusal = REFUSALS[scope.category] || REFUSALS.ILEGAL;
    ui.renderRefusal(dom.answerArea, {
      ...refusal,
      reason: scope.reason,
      alternative: scope.alternative || refusal.alternative
    });
    addHistory({
      type: 'answer',
      status: 'refused',
      title: `Instrução recusada: ${scope.category}`,
      inputPreview: redact(question).slice(0, 200),
      output: null,
      meta: { service: 'text', category: scope.category }
    });
    ui.setServiceStatus(dom.statusText, {
      state: 'warning',
      title: 'Instrução fora do escopo',
      message: 'Nenhuma chamada de IA foi feita. A recusa está no histórico.',
      hint: refusal.alternative
    });
    return;
  }

  // A instrução ajusta o rascunho existente: sem triagem não há o que ajustar.
  const currentDraft = state.triage?.draftReply?.trim() || '';
  if (!currentDraft) {
    ui.setServiceStatus(dom.statusText, {
      state: 'warning',
      title: 'Sem rascunho para ajustar',
      message: 'Gere a triagem (etapa 3) primeiro: a instrução por voz ajusta o rascunho de resposta, não cria um do zero.'
    });
    ui.scrollIntoView(dom.stepStudy);
    return;
  }

  const safe = await ensureSafeToSend([
    { label: 'E-mail', text: material },
    { label: 'Rascunho atual', text: currentDraft },
    { label: 'Instrução', text: question }
  ]);
  if (safe === null) {
    addHistory({
      type: 'answer',
      status: 'canceled',
      title: 'Envio cancelado: dados pessoais',
      inputPreview: redact(question).slice(0, 200),
      output: null,
      meta: { service: 'text' }
    });
    ui.setServiceStatus(dom.statusText, {
      state: 'info',
      title: 'Envio cancelado',
      message: 'Nada foi enviado ao Groq. Mascare os dados ou edite a instrução e tente de novo.'
    });
    return;
  }
  const [safeMaterial, safeDraft, safeQuestion] = safe;

  const controller = new AbortController();
  setBusy('text', true);
  ui.setServiceStatus(dom.statusText, {
    state: 'loading',
    title: 'Ajustando o rascunho',
    message: 'Enviando e-mail, rascunho e instrução ao Groq…'
  });

  const started = performance.now();
  try {
    const adjusted = await applyInstruction({
      material: safeMaterial,
      draftReply: safeDraft,
      question: safeQuestion,
      tone: dom.toneSelect?.value || 'formal',
      apiKey,
      signal: controller.signal
    });
    const durationMs = Math.round(performance.now() - started);

    // O rascunho ajustado substitui o atual no estado e na aba "Resposta".
    // `instruction` guarda a instrução já mascarada (nunca o texto original sensível).
    const adjustment = { ...adjusted, instruction: clampText(safeQuestion, 300) };
    state.adjustment = adjustment;
    state.triage = {
      ...state.triage,
      draftReply: adjusted.draftReply,
      gaps: [...new Set([...(state.triage.gaps || []), ...adjusted.gaps])].slice(0, 12)
    };
    ui.renderTriage(state.triage, adjustment);
    ui.renderAdjustment(adjustment, dom.answerArea);
    // O novo rascunho exige nova revisão humana (libera cópia e exportação só depois).
    if (dom.reviewCheck) dom.reviewCheck.checked = false;
    syncExport();
    ui.activateTab(dom.studyTabs, 'draft');
    ui.setServiceStatus(dom.statusText, {
      state: 'success',
      title: 'Rascunho ajustado pela instrução de voz',
      message:
        adjusted.grounded === false
          ? 'O ajuste não foi totalmente sustentado pelo e-mail. Revise a citação e marque "Revisei" de novo.'
          : 'Revise o novo rascunho na aba "Resposta" e marque "Revisei" de novo antes de copiar ou exportar.'
    });
    addAudit({
      service: 'text',
      action: 'ajuste do rascunho por instrução (texto)',
      bytes: safeMaterial.length + safeDraft.length + safeQuestion.length,
      status: 'ok'
    });
    addHistory({
      type: 'answer',
      status: 'success',
      title: 'Rascunho ajustado por instrução',
      inputPreview: redact(safeQuestion).slice(0, 200),
      output: adjustment,
      meta: {
        service: 'text',
        model: CONFIG.providers.groq.chatModel,
        durationMs
      }
    });
    ui.scrollIntoView(dom.answerArea);
    debugLog('ajuste concluído', { durationMs, grounded: adjusted.grounded });
  } catch (error) {
    const info = describeError(error);
    addAudit({
      service: 'text',
      action: 'ajuste do rascunho por instrução (texto)',
      bytes: safeMaterial.length + safeDraft.length + safeQuestion.length,
      status: 'erro'
    });
    addHistory({
      type: 'answer',
      status: 'error',
      title: 'Falha ao ajustar o rascunho',
      inputPreview: redact(safeQuestion).slice(0, 200),
      output: null,
      meta: {
        service: 'text',
        model: CONFIG.providers.groq.chatModel,
        errorCode: info.code
      }
    });
    showServiceError('text', error, handleAsk, 'Falha no ajuste do rascunho (Groq)');
  } finally {
    setBusy('text', false);
  }
}

/* ------------------------------------------------------------------ */
/* Erros, status e botões                                              */
/* ------------------------------------------------------------------ */

function describeError(error) {
  const rawCode = error && typeof error.code === 'string' ? error.code : '';
  const code =
    rawCode ||
    (error?.name === 'AbortError' ? 'TIMEOUT' : 'UNKNOWN');
  const retryAfterMs = Number(error?.retryAfterMs);
  const rawDetail = error?.raw || error?.detail || error?.response || error?.cause?.raw;
  const fallback = error?.message ? String(error.message).slice(0, 300) : ERROR_MESSAGES.UNKNOWN;
  const generic = ERROR_MESSAGES[code];
  const message =
    error?.message && (!generic || String(error.message) !== generic)
      ? String(error.message).slice(0, 300)
      : generic || fallback;

  return {
    code,
    message,
    hint: HINTS[code] || '',
    detail: code === 'PARSE' && rawDetail ? String(rawDetail).slice(0, 4000) : '',
    retryAfterMs: Number.isFinite(retryAfterMs) ? retryAfterMs : 0
  };
}

function showServiceError(service, error, retryFn, title) {
  const statusEl = statusForService(service);
  const info = describeError(error);
  const actions = [];
  if (info.code === 'NO_KEY' || info.code === 'INVALID_KEY') {
    actions.push({
      label: 'Abrir configurações',
      onClick: () => openSettings(service === 'vision' ? 'gemini' : 'groq')
    });
  }

  ui.setServiceStatus(statusEl, {
    state: 'error',
    title,
    message: info.message,
    hint: info.hint,
    detail: info.detail,
    retry: typeof retryFn === 'function' ? { label: 'Tentar de novo', onClick: retryFn } : null,
    actions
  });

  if (info.code === 'RATE_LIMIT') startRetryCountdown(statusEl, info.retryAfterMs);
}

function startRetryCountdown(statusElement, retryAfterMs) {
  if (!statusElement) return;
  const retryButton = statusElement.querySelector('.status__actions .btn');
  if (!retryButton) return;

  let remaining = Math.min(120, Math.max(5, Math.round((retryAfterMs || 30000) / 1000)));
  retryButton.disabled = true;
  retryButton.textContent = `Aguarde ${remaining}s`;

  const timer = window.setInterval(() => {
    if (!retryButton.isConnected) {
      window.clearInterval(timer);
      return;
    }
    remaining -= 1;
    if (remaining <= 0) {
      window.clearInterval(timer);
      retryButton.disabled = false;
      retryButton.textContent = 'Tentar de novo';
      return;
    }
    retryButton.textContent = `Aguarde ${remaining}s`;
  }, 1000);
}

function setBusy(service, value) {
  state.busy[service] = value;
  const sections = { vision: dom.stepMaterial, text: dom.stepStudy, audio: dom.stepAudio };
  const section = sections[service];
  if (section) {
    if (value) section.setAttribute('aria-busy', 'true');
    else section.removeAttribute('aria-busy');
  }
  syncButtons();
}

function syncButtons() {
  const busy = state.busy;
  if (dom.analyzeBtn) dom.analyzeBtn.disabled = busy.vision || !state.image;
  if (dom.pickFileBtn) dom.pickFileBtn.disabled = busy.vision;
  if (dom.cameraBtn) dom.cameraBtn.disabled = busy.vision;
  if (dom.useExampleImage) dom.useExampleImage.disabled = busy.vision;
  if (dom.fileInput) dom.fileInput.disabled = busy.vision;
  if (dom.cameraInput) dom.cameraInput.disabled = busy.vision;
  if (dom.clearImageBtn) dom.clearImageBtn.disabled = busy.vision || !state.image;

  if (dom.generateBtn) dom.generateBtn.disabled = busy.text || !(dom.extractedText?.value.trim().length > 0);
  if (dom.askBtn) dom.askBtn.disabled = busy.text;

  if (dom.recordBtn) dom.recordBtn.disabled = busy.audio || state.recording;
  if (dom.stopRecordBtn) {
    dom.stopRecordBtn.hidden = !state.recording;
    dom.stopRecordBtn.disabled = !state.recording;
  }
  if (dom.audioUploadBtn) dom.audioUploadBtn.disabled = busy.audio || state.recording;
  if (dom.audioUpload) dom.audioUpload.disabled = busy.audio || state.recording;
  if (dom.useExampleAudio) dom.useExampleAudio.disabled = busy.audio || state.recording;
  if (dom.clearAudioBtn) dom.clearAudioBtn.disabled = busy.audio || !state.audio;
  if (dom.transcribeBtn) dom.transcribeBtn.disabled = busy.audio || !state.audio;
}

function syncExport() {
  const enabled = Boolean(state.triage) && Boolean(dom.reviewCheck?.checked);
  if (dom.exportMd) dom.exportMd.disabled = !enabled;
  if (dom.exportJson) dom.exportJson.disabled = !enabled;
  // "Copiar rascunho" segue exatamente a mesma regra da exportação (revisão humana).
  ui.setDraftCopyEnabled(enabled);
}

/* ------------------------------------------------------------------ */
/* Exportação                                                          */
/* ------------------------------------------------------------------ */

function handleExport(format) {
  if (!state.triage) {
    ui.toast('Gere a triagem antes de exportar.', 'warning');
    return;
  }
  if (!dom.reviewCheck?.checked) {
    ui.toast('Marque "Revisei o conteúdo" antes de exportar.', 'warning');
    dom.reviewCheck?.focus();
    return;
  }

  const payload = {
    material: dom.extractedText?.value || '',
    triage: state.triage,
    adjustment: state.adjustment,
    createdAt: new Date().toISOString()
  };

  if (format === 'json') {
    download(ui.exportFileName('json'), ui.buildTriageJson(payload), 'application/json');
  } else {
    download(ui.exportFileName('md'), ui.buildTriageMarkdown(payload), 'text/markdown');
  }
  ui.toast(`Exportação ${format.toUpperCase()} gerada.`, 'success');
}

function handleExportHistory(format) {
  const entries = store.history.list();
  if (!entries.length) {
    ui.toast('Nenhuma atividade no histórico para exportar.', 'warning');
    return;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'json') {
    download(`ecomail-${stamp}-historico.json`, ui.buildHistoryJson(entries), 'application/json');
  } else {
    download(`ecomail-${stamp}-historico.md`, ui.buildHistoryMarkdown(entries), 'text/markdown');
  }
  ui.toast('Histórico exportado.', 'success');
}

async function handleClearHistory() {
  const confirmed = await ui.confirmAction({
    title: 'Limpar histórico e chaves?',
    message:
      'Isso apaga o histórico deste navegador. As chaves também serão removidas. Esta ação não pode ser desfeita.',
    confirmLabel: 'Limpar tudo',
    danger: true
  });
  if (!confirmed) return;

  store.history.clear();
  store.audit.clear();
  store.keys.clear();
  store.consent.clear();

  resetWorkspace();
  syncKeyBadges();
  updateKeyHints();
  refreshHistory();
  refreshAudit();
  ui.toast('Histórico, chaves e log apagados.', 'success');
}

function handleClearAudit() {
  store.audit.clear();
  refreshAudit();
  ui.toast('Log de auditoria limpo.', 'success');
}

function resetWorkspace() {
  if (state.recording) cancelRecording();
  clearImage();
  resetAudio();
  if (dom.transcript) dom.transcript.value = '';
  state.transcript = '';
  state.adjustment = null;
  ui.resetAnswer(dom.answerArea);
  if (dom.consentCheck) dom.consentCheck.checked = false;
  ui.clearServiceStatus(dom.statusVision);
  ui.clearServiceStatus(dom.statusText);
  ui.clearServiceStatus(dom.statusAudio);
  syncButtons();
  syncExport();
}

/* ------------------------------------------------------------------ */
/* Histórico e auditoria                                               */
/* ------------------------------------------------------------------ */

function addHistory(entry) {
  try {
    store.history.add(entry);
  } catch (error) {
    console.error('[EcoMail Triagem] falha ao salvar histórico', error);
  }
  refreshHistory();
}

function refreshHistory() {
  ui.renderHistory(store.history.list());
}

function addAudit(entry) {
  try {
    store.audit.add(entry);
  } catch (error) {
    console.error('[EcoMail Triagem] falha ao salvar auditoria', error);
  }
  refreshAudit();
}

function refreshAudit() {
  ui.renderAudit(store.audit.list());
}

/* ------------------------------------------------------------------ */
/* Bootstrap                                                           */
/* ------------------------------------------------------------------ */

try {
  init();
} catch (error) {
  console.error('[EcoMail Triagem] falha ao inicializar', error);
  const region = document.getElementById('toast-region');
  if (region) {
    const box = document.createElement('div');
    box.className = 'toast toast--error';
    box.textContent = 'Não foi possível inicializar o app. Recarregue a página.';
    region.appendChild(box);
  }
}
