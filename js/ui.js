/**
 * Camada de UI do EcoMail Triagem.
 *
 * Regra de ouro: nenhum dado vindo de modelo é inserido com innerHTML.
 * Toda saída é construída com createElement/textContent.
 */

import { formatBytes } from './utils.js';
import { redact, SENSITIVE_TYPE_LABELS } from './ethics.js';

const SERVICE_LABELS = Object.freeze({
  vision: 'Visão (Gemini)',
  text: 'Texto (Groq)',
  audio: 'Áudio (Groq)'
});

const STATUS_LABELS = Object.freeze({
  success: 'sucesso',
  error: 'erro',
  refused: 'recusado',
  canceled: 'cancelado',
  pending: 'pendente'
});

export function $(selector, root = document) {
  return root.querySelector(selector);
}

export function $$(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

/**
 * Cria um elemento com filhos seguros.
 * @param {string} tag
 * @param {{className?: string, text?: string, attrs?: Record<string, unknown>, children?: Array<Node|string>}} [options]
 */
export function createEl(tag, options = {}) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined && options.text !== null) node.textContent = String(options.text);

  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value === false || value === null || value === undefined) continue;
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }

  if (options.children) {
    for (const child of options.children) {
      if (child === null || child === undefined) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  }

  return node;
}

export function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function openDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
    dialog.classList.add('is-open');
  }
  const autofocus =
    dialog.querySelector('[data-autofocus]') || dialog.querySelector('button, input, textarea, select, a[href]');
  if (autofocus && typeof autofocus.focus === 'function') {
    try {
      autofocus.focus();
    } catch {
      /* foco é melhoria, não requisito */
    }
  }
}

export function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function' && dialog.open) {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
    dialog.classList.remove('is-open');
  }
}

export function scrollIntoView(element) {
  if (!element || typeof element.scrollIntoView !== 'function') return;
  const reduce =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export function toast(message, kind = 'info') {
  const region = $('#toast-region');
  if (!region) return;

  const box = createEl('div', { className: `toast toast--${kind}` });
  box.appendChild(createEl('p', { className: 'toast__message', text: message }));
  const close = createEl('button', {
    className: 'toast__close',
    text: '×',
    attrs: { type: 'button', 'aria-label': 'Fechar aviso' }
  });
  close.addEventListener('click', () => box.remove());
  box.appendChild(close);
  region.appendChild(box);

  window.setTimeout(() => {
    if (box.isConnected) box.remove();
  }, 6500);
}

/**
 * Modal de confirmação genérico. Retorna Promise<boolean>.
 */
export function confirmAction(options = {}) {
  const dialog = $('#confirm-modal');
  const titleEl = $('#confirm-title');
  const messageEl = $('#confirm-message');
  const okBtn = $('#confirm-ok');
  const cancelBtn = $('#confirm-cancel');
  if (!dialog || !titleEl || !messageEl || !okBtn || !cancelBtn) {
    return Promise.resolve(window.confirm(options.message || 'Confirmar?'));
  }

  titleEl.textContent = options.title || 'Confirmar';
  messageEl.textContent = options.message || '';
  okBtn.textContent = options.confirmLabel || 'Confirmar';
  cancelBtn.textContent = options.cancelLabel || 'Cancelar';
  okBtn.classList.toggle('btn-danger', Boolean(options.danger));
  okBtn.classList.toggle('btn-primary', !options.danger);

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = () => {
      okBtn.removeEventListener('click', finishOk);
      cancelBtn.removeEventListener('click', finishCancel);
      dialog.removeEventListener('close', finishCancel);
    };

    const finish = (value) => {
      if (settled) return;
      settled = true;
      cleanup();
      closeDialog(dialog);
      resolve(value);
    };

    const finishOk = () => finish(true);
    const finishCancel = () => finish(false);

    okBtn.addEventListener('click', finishOk);
    cancelBtn.addEventListener('click', finishCancel);
    dialog.addEventListener('close', finishCancel);

    openDialog(dialog);
  });
}

/**
 * Modal de decisão sobre dados sensíveis. Retorna Promise<boolean>.
 * @param {{items: Array<{label: string, text: string, scan: {found: boolean, types: string[]}}>, actionLabel?: string}} options
 */
export function requestSensitiveDecision(options = {}) {
  const dialog = $('#sensitive-modal');
  const typesEl = $('#sensitive-types');
  const previewEl = $('#sensitive-preview');
  const sendBtn = $('#sensitive-send');
  const cancelBtn = $('#sensitive-cancel');
  if (!dialog || !typesEl || !previewEl || !sendBtn || !cancelBtn) {
    return Promise.resolve(false);
  }

  const items = Array.isArray(options.items) ? options.items : [];
  const types = [];
  for (const item of items) {
    for (const type of item?.scan?.types || []) {
      if (!types.includes(type)) types.push(type);
    }
  }

  clear(typesEl);
  for (const type of types) {
    typesEl.appendChild(createEl('li', { text: SENSITIVE_TYPE_LABELS[type] || type }));
  }

  clear(previewEl);
  for (const item of items) {
    if (!item || !item.scan || !item.scan.found) continue;
    previewEl.appendChild(createEl('h3', { text: item.label || 'Texto' }));
    previewEl.appendChild(createEl('pre', { text: redact(String(item.text || '')).slice(0, 700) }));
  }

  sendBtn.textContent = options.actionLabel || 'Enviar mascarado';

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = () => {
      sendBtn.removeEventListener('click', finishSend);
      cancelBtn.removeEventListener('click', finishCancel);
      dialog.removeEventListener('close', finishCancel);
    };

    const finish = (value) => {
      if (settled) return;
      settled = true;
      cleanup();
      closeDialog(dialog);
      resolve(value);
    };

    const finishSend = () => finish(true);
    const finishCancel = () => finish(false);

    sendBtn.addEventListener('click', finishSend);
    cancelBtn.addEventListener('click', finishCancel);
    dialog.addEventListener('close', finishCancel);

    openDialog(dialog);
  });
}

function panelForTab(tab) {
  const id = tab.getAttribute('aria-controls');
  return id ? document.getElementById(id) : null;
}

function selectTab(tab, tabs, focus = true) {
  for (const candidate of tabs) {
    const selected = candidate === tab;
    candidate.setAttribute('aria-selected', selected ? 'true' : 'false');
    candidate.tabIndex = selected ? 0 : -1;
    candidate.classList.toggle('is-active', selected);
    const panel = panelForTab(candidate);
    if (panel) panel.hidden = !selected;
  }
  if (focus) tab.focus();
}

export function initTabs(tablist) {
  if (!tablist || tablist.dataset.tabsReady === '1') return;
  const tabs = $$('[role="tab"]', tablist);
  if (!tabs.length) return;
  tablist.dataset.tabsReady = '1';

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab, tabs));
    tab.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex === null) return;
      event.preventDefault();
      selectTab(tabs[nextIndex], tabs);
    });
  });
}

export function activateTab(tablist, name) {
  if (!tablist) return;
  const tabs = $$('[role="tab"]', tablist);
  const target = tabs.find((tab) => tab.dataset.tab === name);
  if (target) selectTab(target, tabs, false);
}

/**
 * Renderiza um bloco de status/erro/sucesso para um serviço.
 */
export function setServiceStatus(element, options = {}) {
  if (!element) return;
  const state = options.state || 'info';
  clear(element);
  element.hidden = false;
  element.dataset.state = state;
  if (state === 'loading') element.setAttribute('aria-busy', 'true');
  else element.removeAttribute('aria-busy');

  const box = createEl('div', { className: `status status--${state}` });
  if (state === 'error') box.setAttribute('role', 'alert');

  if (options.title) box.appendChild(createEl('p', { className: 'status__title', text: options.title }));
  if (options.message) box.appendChild(createEl('p', { className: 'status__message', text: options.message }));
  if (options.hint) box.appendChild(createEl('p', { className: 'status__hint', text: options.hint }));
  if (options.detail) box.appendChild(createEl('pre', { className: 'status__detail', text: String(options.detail) }));

  const buttons = [];
  if (options.retry && typeof options.retry.onClick === 'function') {
    buttons.push({ label: options.retry.label || 'Tentar de novo', onClick: options.retry.onClick, primary: true });
  }
  for (const action of options.actions || []) {
    if (action && typeof action.onClick === 'function') buttons.push(action);
  }

  if (buttons.length) {
    const row = createEl('div', { className: 'status__actions' });
    for (const action of buttons) {
      const button = createEl('button', {
        className: `btn btn-small ${action.primary ? 'btn-primary' : ''}`,
        text: action.label,
        attrs: { type: 'button' }
      });
      button.addEventListener('click', action.onClick);
      row.appendChild(button);
    }
    box.appendChild(row);
  }

  element.appendChild(box);
}

export function clearServiceStatus(element) {
  if (!element) return;
  clear(element);
  element.hidden = true;
  delete element.dataset.state;
  element.removeAttribute('aria-busy');
}

/* ------------------------------------------------------------------ */
/* Renderização de conteúdo de IA                                      */
/* ------------------------------------------------------------------ */

function aiBadge() {
  return createEl('span', { className: 'ai-badge', text: 'Gerado por IA • rascunho' });
}

function reviewButton() {
  const button = createEl('button', {
    className: 'btn btn-ghost btn-small',
    text: 'Revisar',
    attrs: { type: 'button', 'aria-label': 'Ir para a revisão humana do conteúdo' }
  });
  button.addEventListener('click', () => {
    const check = $('#review-check');
    if (!check) return;
    scrollIntoView(check);
    check.focus();
  });
  return button;
}

function aiBadgeRow() {
  const row = createEl('div', { className: 'ai-badge-row' });
  row.appendChild(aiBadge());
  row.appendChild(reviewButton());
  return row;
}

function citation(source) {
  const wrap = createEl('div', { className: 'citation' });
  const value = typeof source === 'string' ? source.trim() : '';
  if (!value || /^não consta/i.test(value)) {
    wrap.appendChild(createEl('span', { className: 'citation__empty', text: 'Fonte: não consta no e-mail' }));
    return wrap;
  }
  wrap.appendChild(createEl('span', { className: 'citation__label', text: 'Fonte no e-mail' }));
  wrap.appendChild(createEl('blockquote', { className: 'citation__quote', text: value }));
  return wrap;
}

function notesList(items) {
  const list = createEl('ul', { className: 'notes' });
  for (const item of items) list.appendChild(createEl('li', { text: item }));
  return list;
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeText(value, fallback = '') {
  if (typeof value === 'string') return value.trim() ? value : fallback;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

export function renderStudy(study) {
  const summaryPanel = $('#tab-summary');
  const actionsPanel = $('#tab-flashcards');
  const replyPanel = $('#tab-quiz');
  const triagePanel = $('#tab-glossary');
  const gapsPanel = $('#tab-gaps');
  for (const panel of [summaryPanel, actionsPanel, replyPanel, triagePanel, gapsPanel]) clear(panel);

  if (!study || typeof study !== 'object') return;

  const chip = (label, value, kind = '') => {
    const item = createEl('span', { className: `chip ${kind}`.trim() });
    item.textContent = `${label}: ${value || '—'}`;
    return item;
  };

  /* Resumo + classificação */
  if (summaryPanel) {
    summaryPanel.appendChild(aiBadgeRow());
    summaryPanel.appendChild(createEl('h3', { text: 'Resumo do e-mail' }));
    summaryPanel.appendChild(
      createEl('p', { className: 'prose', text: safeText(study.summary, 'não consta no e-mail') })
    );

    const chips = createEl('div', { className: 'analysis-meta' });
    chips.appendChild(chip('Intenção', safeText(study.intent, 'outro'), 'chip--intent'));
    chips.appendChild(chip('Tom do remetente', safeText(study.senderTone, 'neutro'), 'chip--tone'));
    chips.appendChild(chip('Urgência', safeText(study.urgency, 'baixa'), `chip--urgency-${safeText(study.urgency, 'baixa')}`));
    summaryPanel.appendChild(chips);

    if (study.urgencyReason) {
      summaryPanel.appendChild(
        createEl('p', { className: 'field-hint', text: `Urgência: ${safeText(study.urgencyReason)}` })
      );
    }
    if (study.intentEvidence) summaryPanel.appendChild(citation(study.intentEvidence));
    if (study.toneEvidence) summaryPanel.appendChild(citation(study.toneEvidence));

    const warnings = safeArray(study.warnings);
    if (warnings.length) {
      summaryPanel.appendChild(createEl('h3', { text: 'Avisos do modelo' }));
      summaryPanel.appendChild(notesList(warnings.map((item) => safeText(item))));
    }
  }

  /* Ações recomendadas */
  if (actionsPanel) {
    actionsPanel.appendChild(aiBadgeRow());
    actionsPanel.appendChild(createEl('h3', { text: 'Ações recomendadas' }));
    const actions = safeArray(study.flashcards);
    if (!actions.length) {
      actionsPanel.appendChild(createEl('p', { className: 'muted', text: 'Nenhuma ação foi sugerida.' }));
    }
    actions.forEach((action, index) => {
      const article = createEl('article', { className: 'study-card' });
      article.appendChild(createEl('h4', { text: `${index + 1}. ${safeText(action?.question, 'Ação')}` }));
      article.appendChild(
        createEl('p', { className: 'prose', text: safeText(action?.answer, 'não consta no e-mail') })
      );
      article.appendChild(citation(action?.source));
      actionsPanel.appendChild(article);
    });
  }

  /* Rascunho de resposta */
  if (replyPanel) {
    replyPanel.appendChild(aiBadgeRow());
    replyPanel.appendChild(createEl('h3', { text: 'Rascunho de resposta' }));
    replyPanel.appendChild(
      createEl('p', {
        className: 'muted small',
        text: 'Revise o tom, os dados e os trechos [completar] antes de copiar. O app não envia e-mails.'
      })
    );
    const draft = safeText(study.draftReply, '');
    if (!draft) {
      replyPanel.appendChild(createEl('p', { className: 'muted', text: 'O modelo não gerou um rascunho.' }));
    } else {
      const box = createEl('div', { className: 'draft-box' });
      box.appendChild(createEl('p', { className: 'prose draft-text', text: draft }));
      const copy = createEl('button', {
        className: 'btn btn-small btn-primary',
        text: 'Copiar rascunho',
        attrs: { type: 'button' }
      });
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(draft);
          toast('Rascunho copiado. Revise antes de enviar.', 'success');
        } catch {
          const area = document.createElement('textarea');
          area.value = draft;
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          try { document.execCommand('copy'); toast('Rascunho copiado. Revise antes de enviar.', 'success'); }
          catch { toast('Não foi possível copiar. Selecione o texto manualmente.', 'error'); }
          area.remove();
        }
      });
      box.appendChild(copy);
      replyPanel.appendChild(box);
    }
  }

  /* Triagem: pontos-chave, riscos e dados extraídos */
  if (triagePanel) {
    triagePanel.appendChild(aiBadgeRow());
    const topics = safeArray(study.topics);
    triagePanel.appendChild(createEl('h3', { text: 'Pontos-chave' }));
    if (!topics.length) {
      triagePanel.appendChild(createEl('p', { className: 'muted', text: 'Nenhum ponto-chave foi extraído.' }));
    }
    topics.forEach((topic, index) => {
      const card = createEl('article', { className: 'study-card' });
      card.appendChild(createEl('h4', { text: `${index + 1}. ${safeText(topic?.title, 'Ponto')}` }));
      card.appendChild(
        createEl('p', { className: 'prose', text: safeText(topic?.explanation, 'não consta no e-mail') })
      );
      card.appendChild(citation(topic?.source));
      triagePanel.appendChild(card);
    });

    triagePanel.appendChild(createEl('h3', { text: 'Riscos identificados' }));
    const risks = safeArray(study.risks);
    if (!risks.length) {
      triagePanel.appendChild(createEl('p', { className: 'muted', text: 'Nenhum risco foi sinalizado.' }));
    }
    risks.forEach((risk) => {
      const card = createEl('article', { className: 'risk-card' });
      const head = createEl('div', { className: 'risk-head' });
      head.appendChild(createEl('strong', { text: safeText(risk?.type, 'risco') }));
      head.appendChild(createEl('span', { className: `chip chip--risk-${safeText(risk?.severity, 'media')}`, text: `Severidade: ${safeText(risk?.severity, 'media')}` }));
      card.appendChild(head);
      card.appendChild(createEl('p', { className: 'prose', text: safeText(risk?.description, 'não consta no e-mail') }));
      if (risk?.evidence) card.appendChild(citation(risk.evidence));
      triagePanel.appendChild(card);
    });

    const glossary = safeArray(study.glossary);
    if (glossary.length) {
      triagePanel.appendChild(createEl('h3', { text: 'Dados extraídos' }));
      const list = createEl('dl', { className: 'glossary-list' });
      for (const entry of glossary) {
        const item = createEl('div', { className: 'glossary-item' });
        item.appendChild(createEl('dt', { text: safeText(entry?.term, 'Dado') }));
        item.appendChild(createEl('dd', { text: safeText(entry?.definition, 'não consta no e-mail') }));
        list.appendChild(item);
      }
      triagePanel.appendChild(list);
    }
  }

  /* Dados faltantes */
  if (gapsPanel) {
    gapsPanel.appendChild(aiBadgeRow());
    const gaps = safeArray(study.gaps).map((gap) => safeText(gap)).filter(Boolean);
    gapsPanel.appendChild(createEl('h3', { text: 'Dados faltantes' }));
    if (gaps.length) {
      const list = createEl('ul', { className: 'notes' });
      for (const gap of gaps) list.appendChild(createEl('li', { text: gap }));
      gapsPanel.appendChild(list);
    } else {
      gapsPanel.appendChild(
        createEl('p', { className: 'muted', text: 'O modelo não apontou dados faltantes; isso não garante que o e-mail esteja completo.' })
      );
    }
    gapsPanel.appendChild(
      createEl('p', {
        className: 'field-hint',
        text: 'No rascunho, todo dado ausente deve aparecer como [completar]. Nunca invente prazo, valor ou protocolo.'
      })
    );
  }
}

let quizRenderId = 0;

export function resetStudy() {
  quizRenderId += 1;
  for (const id of ['tab-summary', 'tab-flashcards', 'tab-quiz', 'tab-glossary', 'tab-gaps']) {
    clear(document.getElementById(id));
  }
}

export function renderAnswer(answer, container) {
  if (!container) return;
  clear(container);
  if (!answer || typeof answer !== 'object') {
    resetAnswer(container);
    return;
  }

  const card = createEl('article', { className: 'study-card' });
  card.appendChild(aiBadge());
  card.appendChild(createEl('h3', { text: 'Resposta / instrução' }));
  card.appendChild(
    createEl('p', {
      className: 'prose',
      text: safeText(answer.answer, 'não consta no e-mail')
    })
  );

  if (answer.grounded === false) {
    card.appendChild(
      createEl('div', {
        className: 'alert alert--warning',
        text: 'O modelo não encontrou esta resposta no e-mail. Trate como não confirmado.'
      })
    );
  }

  card.appendChild(citation(answer.citation));

  const warnings = safeArray(answer.warnings).map((warning) => safeText(warning)).filter(Boolean);
  if (warnings.length) card.appendChild(notesList(warnings));

  container.appendChild(card);
}

export function resetAnswer(container) {
  const target = container || $('#answer-area');
  if (!target) return;
  clear(target);
  target.appendChild(
    createEl('p', {
      className: 'muted',
      text: 'A resposta ou o rascunho ajustado aparece aqui, com citação do e-mail.'
    })
  );
}

export function renderRefusal(container, refusal) {
  if (!container) return;
  clear(container);
  container.hidden = false;

  const card = createEl('div', { className: 'refusal' });
  card.setAttribute('role', 'alert');
  card.appendChild(createEl('p', { className: 'refusal__tag', text: 'Fora do escopo' }));
  card.appendChild(createEl('h3', { text: safeText(refusal?.title, 'Pedido fora do escopo') }));
  card.appendChild(createEl('p', { text: safeText(refusal?.message) }));
  if (refusal?.reason) {
    card.appendChild(createEl('p', { className: 'muted small', text: `Motivo: ${refusal.reason}` }));
  }
  if (refusal?.alternative) {
    card.appendChild(
      createEl('p', {
        className: 'small',
        children: [createEl('strong', { text: 'Alternativa: ' }), refusal.alternative]
      })
    );
  }
  card.appendChild(
    createEl('p', {
      className: 'muted small',
      text: 'A recusa foi registrada no histórico. Nenhuma chamada de IA foi feita.'
    })
  );
  container.appendChild(card);
}

/* ------------------------------------------------------------------ */
/* Histórico e auditoria                                               */
/* ------------------------------------------------------------------ */

export function formatDateTime(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
  } catch {
    return date.toLocaleString('pt-BR');
  }
}

function statusClass(status) {
  return STATUS_LABELS[status] ? status : 'pending';
}

function serviceLabel(service) {
  return SERVICE_LABELS[service] || service || 'serviço';
}

export function renderHistory(entries) {
  const list = $('#history-list');
  const empty = $('#history-empty');
  if (!list) return;
  clear(list);

  const items = Array.isArray(entries) ? entries : [];
  if (empty) empty.hidden = items.length > 0;

  for (const entry of items) {
    const status = statusClass(entry.status);
    const item = createEl('li', { className: `history-item history-item--${status}` });

    const head = createEl('div', { className: 'history-item__head' });
    head.appendChild(
      createEl('span', {
        className: `status-badge status-badge--${status}`,
        text: STATUS_LABELS[status] || status
      })
    );
    head.appendChild(createEl('p', { className: 'history-item__title', text: entry.title || 'Atividade' }));
    head.appendChild(
      createEl('time', {
        className: 'history-item__time',
        text: formatDateTime(entry.createdAt),
        attrs: { datetime: entry.createdAt || '' }
      })
    );
    item.appendChild(head);

    if (entry.inputPreview) {
      item.appendChild(createEl('p', { className: 'history-item__preview', text: entry.inputPreview }));
    }

    const meta = entry.meta || {};
    if (meta.service) {
      item.appendChild(
        createEl('p', {
          className: 'history-item__meta',
          text: `${serviceLabel(meta.service)}${meta.model ? ` • ${meta.model}` : ''}${
            Number.isFinite(meta.durationMs) ? ` • ${(meta.durationMs / 1000).toFixed(1)} s` : ''
          }`
        })
      );
    }

    const details = createEl('details');
    details.appendChild(createEl('summary', { text: 'Detalhes' }));
    const dl = createEl('dl');
    const pairs = [
      ['Tipo', entry.type || '—'],
      ['Status', STATUS_LABELS[status] || status || '—'],
      ['Serviço', meta.service ? serviceLabel(meta.service) : '—'],
      ['Modelo', meta.model || '—'],
      ['Duração', Number.isFinite(meta.durationMs) ? `${(meta.durationMs / 1000).toFixed(1)} s` : '—'],
      ['Código de erro', meta.errorCode || '—']
    ];
    for (const [label, value] of pairs) {
      dl.appendChild(createEl('dt', { text: label }));
      dl.appendChild(createEl('dd', { text: String(value) }));
    }
    details.appendChild(dl);
    item.appendChild(details);

    list.appendChild(item);
  }
}

export function renderAudit(entries) {
  const list = $('#audit-list');
  const empty = $('#audit-empty');
  if (!list) return;
  clear(list);

  const items = Array.isArray(entries) ? entries : [];
  if (empty) empty.hidden = items.length > 0;

  for (const entry of items) {
    const item = createEl('li');
    item.appendChild(
      createEl('time', {
        text: formatDateTime(entry.at),
        attrs: { datetime: entry.at || '' }
      })
    );
    item.appendChild(createEl('span', { text: `${serviceLabel(entry.service)} — ${entry.action || 'envio'}` }));
    if (entry.bytes) item.appendChild(createEl('span', { text: formatBytes(entry.bytes) }));
    item.appendChild(
      createEl('span', {
        className: `status-badge status-badge--${entry.status === 'erro' ? 'error' : 'success'}`,
        text: entry.status || 'ok'
      })
    );
    list.appendChild(item);
  }
}

/* ------------------------------------------------------------------ */
/* Exportação                                                          */
/* ------------------------------------------------------------------ */

function dateStamp(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function quizLetter(index) {
  return String.fromCharCode(65 + index);
}

export function buildStudyMarkdown(payload = {}) {
  const { material = '', study = null, answer = null, createdAt = new Date().toISOString() } = payload;
  const lines = [];
  lines.push('# EcoMail Triagem — análise do e-mail', '');
  lines.push(`Gerado em: ${formatDateTime(createdAt)}`, '');
  lines.push('> Aviso: conteúdo gerado por IA • rascunho. Pode conter erros, omissões ou viés. Revise antes de copiar ou enviar.');
  lines.push('');

  if (material) lines.push('## E-mail (texto)', '', material, '');

  if (study) {
    lines.push('## Resumo', '', safeText(study.summary, 'não consta no e-mail'), '');
    lines.push(
      `**Intenção:** ${safeText(study.intent, 'outro')}  `,
      `**Tom do remetente:** ${safeText(study.senderTone, 'neutro')}  `,
      `**Urgência:** ${safeText(study.urgency, 'baixa')}${study.urgencyReason ? ` — ${safeText(study.urgencyReason)}` : ''}`,
      ''
    );
    if (study.intentEvidence) lines.push(`> Evidência da intenção: ${safeText(study.intentEvidence)}`, '');
    if (study.toneEvidence) lines.push(`> Evidência do tom: ${safeText(study.toneEvidence)}`, '');

    const topics = safeArray(study.topics);
    if (topics.length) {
      lines.push('## Pontos-chave', '');
      topics.forEach((topic, index) => {
        lines.push(`### ${index + 1}. ${safeText(topic?.title, 'Ponto')}`, '');
        lines.push(safeText(topic?.explanation, 'não consta no e-mail'), '');
        lines.push(`> Fonte: ${safeText(topic?.source, 'não consta no e-mail')}`, '');
      });
    }

    const actions = safeArray(study.flashcards);
    if (actions.length) {
      lines.push('## Ações recomendadas', '');
      actions.forEach((action, index) => {
        lines.push(`### ${index + 1}. ${safeText(action?.question, 'Ação')}`, '');
        lines.push(safeText(action?.answer, ''), '');
        lines.push(`> Fonte: ${safeText(action?.source, 'não consta no e-mail')}`, '');
      });
    }

    lines.push('## Rascunho de resposta', '', safeText(study.draftReply, 'não gerado'), '');

    const gaps = safeArray(study.gaps).map((gap) => safeText(gap)).filter(Boolean);
    lines.push('## Dados faltantes', '');
    if (gaps.length) {
      for (const gap of gaps) lines.push(`- ${gap}`);
    } else {
      lines.push('- O modelo não apontou dados faltantes; isso não garante que o e-mail esteja completo.');
    }
    lines.push('', '> Todo dado ausente no rascunho deve aparecer como [completar].', '');

    const risks = safeArray(study.risks);
    if (risks.length) {
      lines.push('## Riscos', '');
      risks.forEach((risk) => {
        lines.push(`- **${safeText(risk?.type, 'risco')}** (${safeText(risk?.severity, 'media')}): ${safeText(risk?.description, '')}`);
        if (risk?.evidence) lines.push(`  > Evidência: ${safeText(risk.evidence)}`);
      });
      lines.push('');
    }

    const glossary = safeArray(study.glossary);
    if (glossary.length) {
      lines.push('## Dados extraídos', '');
      for (const entry of glossary) {
        lines.push(`- **${safeText(entry?.term, 'Dado')}:** ${safeText(entry?.definition, 'não consta no e-mail')}`);
      }
      lines.push('');
    }

    const warnings = safeArray(study.warnings).map((warning) => safeText(warning)).filter(Boolean);
    if (warnings.length) {
      lines.push('## Avisos do modelo', '');
      for (const warning of warnings) lines.push(`- ${warning}`);
      lines.push('');
    }
  }

  if (answer) {
    lines.push('## Resposta à instrução', '');
    lines.push(safeText(answer.answer, 'não consta no e-mail'), '');
    lines.push(`> Fonte: ${safeText(answer.citation, 'não consta no e-mail')}`, '');
    lines.push(`Fundamentada no e-mail: ${answer.grounded === true ? 'sim' : 'não'}`, '');
    const warnings = safeArray(answer.warnings).map((warning) => safeText(warning)).filter(Boolean);
    for (const warning of warnings) lines.push(`- ${warning}`);
    if (warnings.length) lines.push('');
  }

  return lines.join('\n');
}

export function buildStudyJson(payload = {}) {
  const { material = '', study = null, answer = null, createdAt = new Date().toISOString() } = payload;
  return JSON.stringify(
    {
      app: 'EcoMail Triagem',
      generatedAt: createdAt,
      notice: 'Conteúdo gerado por IA • rascunho. Revise antes de copiar ou enviar.',
      material,
      study,
      answer,
    },
    null,
    2
  );
}

export function buildHistoryMarkdown(entries) {
  const items = Array.isArray(entries) ? entries : [];
  const lines = ['# EcoMail Triagem — histórico da sessão', '', `Exportado em: ${formatDateTime(new Date().toISOString())}`, ''];
  lines.push('> Aviso: as saídas registradas foram geradas por IA e podem conter erros.', '');

  if (!items.length) {
    lines.push('Nenhuma atividade registrada.');
    return lines.join('\n');
  }

  items.forEach((entry, index) => {
    const status = STATUS_LABELS[entry.status] || entry.status || '—';
    lines.push(`## ${index + 1}. ${safeText(entry.title, 'Atividade')} (${status})`, '');
    lines.push(`- Data: ${formatDateTime(entry.createdAt)}`);
    lines.push(`- Tipo: ${safeText(entry.type, '—')}`);
    const meta = entry.meta || {};
    if (meta.service) lines.push(`- Serviço: ${serviceLabel(meta.service)}`);
    if (meta.model) lines.push(`- Modelo: ${meta.model}`);
    if (Number.isFinite(meta.durationMs)) lines.push(`- Duração: ${(meta.durationMs / 1000).toFixed(1)} s`);
    if (meta.errorCode) lines.push(`- Código de erro: ${meta.errorCode}`);
    if (entry.inputPreview) lines.push('', `> ${entry.inputPreview}`);
    lines.push('');
  });

  return lines.join('\n');
}

export function buildHistoryJson(entries) {
  return JSON.stringify(
    {
      app: 'EcoMail Triagem',
      exportedAt: new Date().toISOString(),
      notice: 'Histórico local. Nenhuma chave de API é armazenada aqui.',
      entries: Array.isArray(entries) ? entries : []
    },
    null,
    2
  );
}

export function exportFileName(extension, date = new Date()) {
  return `ecomail-${dateStamp(date)}.${extension}`;
}
