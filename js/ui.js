/**
 * Camada de UI do EstudoAtivo.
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
    wrap.appendChild(createEl('span', { className: 'citation__empty', text: 'Fonte: não consta no material' }));
    return wrap;
  }
  wrap.appendChild(createEl('span', { className: 'citation__label', text: 'Fonte no material' }));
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
  const flashcardsPanel = $('#tab-flashcards');
  const quizPanel = $('#tab-quiz');
  const glossaryPanel = $('#tab-glossary');
  const gapsPanel = $('#tab-gaps');
  for (const panel of [summaryPanel, flashcardsPanel, quizPanel, glossaryPanel, gapsPanel]) clear(panel);

  if (!study || typeof study !== 'object') return;

  /* Resumo + tópicos */
  if (summaryPanel) {
    summaryPanel.appendChild(aiBadgeRow());
    summaryPanel.appendChild(createEl('h3', { text: 'Resumo' }));
    summaryPanel.appendChild(
      createEl('p', {
        className: 'prose',
        text: safeText(study.summary, 'não consta no material')
      })
    );

    const topics = safeArray(study.topics);
    if (topics.length) {
      summaryPanel.appendChild(createEl('h3', { text: 'Tópicos explicados' }));
      topics.forEach((topic) => {
        const card = createEl('article', { className: 'study-card' });
        card.appendChild(createEl('h4', { text: safeText(topic?.title, 'Tópico') }));
        card.appendChild(
          createEl('p', {
            className: 'prose',
            text: safeText(topic?.explanation, 'não consta no material')
          })
        );
        card.appendChild(citation(topic?.source));
        summaryPanel.appendChild(card);
      });
    }

    const warnings = safeArray(study.warnings);
    if (warnings.length) {
      summaryPanel.appendChild(createEl('h3', { text: 'Avisos do modelo' }));
      summaryPanel.appendChild(notesList(warnings.map((item) => safeText(item))));
    }
  }

  /* Flashcards */
  if (flashcardsPanel) {
    flashcardsPanel.appendChild(aiBadgeRow());
    const flashcards = safeArray(study.flashcards);
    if (!flashcards.length) {
      flashcardsPanel.appendChild(createEl('p', { className: 'muted', text: 'Nenhum flashcard foi gerado.' }));
    }
    flashcards.forEach((card, index) => {
      const article = createEl('article', { className: 'study-card' });
      article.appendChild(createEl('h4', { text: `${index + 1}. ${safeText(card?.question, 'Pergunta')}` }));

      const answer = createEl('div', { className: 'flashcard-answer', attrs: { hidden: true } });
      answer.appendChild(
        createEl('p', {
          className: 'prose',
          children: [createEl('strong', { text: 'Resposta: ' }), safeText(card?.answer, 'não consta no material')]
        })
      );
      answer.appendChild(citation(card?.source));

      const toggle = createEl('button', {
        className: 'btn btn-small',
        text: 'Mostrar resposta',
        attrs: { type: 'button', 'aria-expanded': 'false' }
      });
      toggle.addEventListener('click', () => {
        const showing = !answer.hidden;
        answer.hidden = showing;
        toggle.setAttribute('aria-expanded', showing ? 'false' : 'true');
        toggle.textContent = showing ? 'Mostrar resposta' : 'Ocultar resposta';
      });

      article.appendChild(toggle);
      article.appendChild(answer);
      flashcardsPanel.appendChild(article);
    });
  }

  /* Quiz */
  if (quizPanel) {
    quizPanel.appendChild(aiBadgeRow());
    quizPanel.appendChild(
      createEl('p', {
        className: 'muted small',
        text: 'Escolha uma alternativa e confira. O app não calcula nota: o objetivo é revisar.'
      })
    );
    const quiz = safeArray(study.quiz);
    if (!quiz.length) {
      quizPanel.appendChild(createEl('p', { className: 'muted', text: 'Nenhuma questão foi gerada.' }));
    }

    quiz.forEach((question, index) => {
      const options = safeArray(question?.options).map((option) => safeText(option));
      const correct = Number(question?.correct);
      const item = createEl('article', { className: 'quiz-item study-card' });
      item.appendChild(createEl('h4', { text: `${index + 1}. ${safeText(question?.question, 'Questão')}` }));

      const optionsWrap = createEl('div');
      options.forEach((option, optionIndex) => {
        const label = createEl('label', { className: 'quiz-option' });
        const input = createEl('input', {
          attrs: { type: 'radio', name: `quiz-${index}-${quizRenderId}`, value: String(optionIndex) }
        });
        label.appendChild(input);
        label.appendChild(createEl('span', { text: option || `Alternativa ${optionIndex + 1}` }));
        optionsWrap.appendChild(label);
      });
      item.appendChild(optionsWrap);

      const feedback = createEl('div', { className: 'quiz-feedback', attrs: { 'aria-live': 'polite' } });
      const check = createEl('button', {
        className: 'btn btn-small',
        text: 'Conferir resposta',
        attrs: { type: 'button' }
      });

      check.addEventListener('click', () => {
        const selected = optionsWrap.querySelector('input:checked');
        if (!selected) {
          feedback.className = 'quiz-feedback is-error';
          feedback.textContent = 'Escolha uma alternativa antes de conferir.';
          return;
        }

        const chosen = Number(selected.value);
        const validCorrect = Number.isInteger(correct) && correct >= 0 && correct < options.length;

        $$('input', optionsWrap).forEach((input) => {
          input.disabled = true;
        });
        $$('.quiz-option', optionsWrap).forEach((label, optionIndex) => {
          if (validCorrect && optionIndex === correct) label.classList.add('is-correct');
          if (optionIndex === chosen && validCorrect && chosen !== correct) label.classList.add('is-wrong');
        });

        const correctText = validCorrect ? options[correct] : 'não consta no material';
        const isRight = validCorrect && chosen === correct;
        feedback.className = `quiz-feedback ${isRight ? 'is-ok' : 'is-error'}`;
        feedback.textContent = isRight
          ? 'Você acertou. Compare a justificativa com o material.'
          : `A alternativa correta é: ${correctText}`;

        const explanation = safeText(question?.explanation);
        if (explanation) feedback.appendChild(createEl('p', { text: explanation }));
        feedback.appendChild(citation(question?.source));

        check.disabled = true;
        item.classList.add('is-locked');
      });

      item.appendChild(check);
      item.appendChild(feedback);
      quizPanel.appendChild(item);
    });
  }

  /* Glossário */
  if (glossaryPanel) {
    glossaryPanel.appendChild(aiBadgeRow());
    const glossary = safeArray(study.glossary);
    if (!glossary.length) {
      glossaryPanel.appendChild(createEl('p', { className: 'muted', text: 'Nenhum termo foi gerado.' }));
    }
    const list = createEl('dl', { className: 'glossary-list' });
    for (const entry of glossary) {
      const item = createEl('div', { className: 'glossary-item' });
      item.appendChild(createEl('dt', { text: safeText(entry?.term, 'Termo') }));
      item.appendChild(createEl('dd', { text: safeText(entry?.definition, 'não consta no material') }));
      list.appendChild(item);
    }
    glossaryPanel.appendChild(list);
  }

  /* Lacunas */
  if (gapsPanel) {
    gapsPanel.appendChild(aiBadgeRow());
    const gaps = safeArray(study.gaps).map((gap) => safeText(gap)).filter(Boolean);
    if (gaps.length) {
      const list = createEl('ul', { className: 'notes' });
      for (const gap of gaps) list.appendChild(createEl('li', { text: gap }));
      gapsPanel.appendChild(list);
    } else {
      gapsPanel.appendChild(
        createEl('p', {
          className: 'muted',
          text: 'O modelo não apontou lacunas — isso não garante que o conteúdo esteja completo. Confira no material.'
        })
      );
    }
    gapsPanel.appendChild(
      createEl('p', {
        className: 'field-hint',
        text: 'Quando algo não está no material, o esperado é aparecer "não consta no material".'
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
  card.appendChild(createEl('h3', { text: 'Resposta' }));
  card.appendChild(
    createEl('p', {
      className: 'prose',
      text: safeText(answer.answer, 'não consta no material')
    })
  );

  if (answer.grounded === false) {
    card.appendChild(
      createEl('div', {
        className: 'alert alert--warning',
        text: 'O modelo não encontrou esta resposta no material. Trate como não confirmado.'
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
      text: 'A resposta fundamentada no seu material aparece aqui, com citação.'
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
  lines.push('# EstudoAtivo — material de estudo', '');
  lines.push(`Gerado em: ${formatDateTime(createdAt)}`, '');
  lines.push(
    '> Aviso: conteúdo gerado por IA • rascunho. Pode conter erros, omissões ou viés. Revise antes de usar.'
  );
  lines.push('');

  if (material) {
    lines.push('## Material (texto extraído)', '', material, '');
  }

  if (study) {
    lines.push('## Resumo', '', safeText(study.summary, 'não consta no material'), '');

    const topics = safeArray(study.topics);
    if (topics.length) {
      lines.push('## Tópicos explicados', '');
      topics.forEach((topic, index) => {
        lines.push(`### ${index + 1}. ${safeText(topic?.title, 'Tópico')}`, '');
        lines.push(safeText(topic?.explanation, 'não consta no material'), '');
        lines.push(`> Fonte: ${safeText(topic?.source, 'não consta no material')}`, '');
      });
    }

    const flashcards = safeArray(study.flashcards);
    if (flashcards.length) {
      lines.push('## Flashcards', '');
      flashcards.forEach((card, index) => {
        lines.push(`### ${index + 1}. ${safeText(card?.question, 'Pergunta')}`, '');
        lines.push(`**Resposta:** ${safeText(card?.answer, 'não consta no material')}`, '');
        lines.push(`> Fonte: ${safeText(card?.source, 'não consta no material')}`, '');
      });
    }

    const quiz = safeArray(study.quiz);
    if (quiz.length) {
      lines.push('## Quiz', '');
      quiz.forEach((question, index) => {
        lines.push(`### ${index + 1}. ${safeText(question?.question, 'Questão')}`, '');
        safeArray(question?.options).forEach((option, optionIndex) => {
          lines.push(`- ${quizLetter(optionIndex)}) ${safeText(option)}`);
        });
        const correct = Number(question?.correct);
        lines.push(
          '',
          `**Resposta correta:** ${
            Number.isInteger(correct) && correct >= 0 ? quizLetter(correct) : 'não consta no material'
          }`,
          '',
          `**Justificativa:** ${safeText(question?.explanation, 'não consta no material')}`,
          '',
          `> Fonte: ${safeText(question?.source, 'não consta no material')}`,
          ''
        );
      });
    }

    const glossary = safeArray(study.glossary);
    if (glossary.length) {
      lines.push('## Glossário', '');
      for (const entry of glossary) {
        lines.push(`- **${safeText(entry?.term, 'Termo')}:** ${safeText(entry?.definition, 'não consta no material')}`);
      }
      lines.push('');
    }

    const gaps = safeArray(study.gaps).map((gap) => safeText(gap)).filter(Boolean);
    lines.push('## Lacunas', '');
    if (gaps.length) {
      for (const gap of gaps) lines.push(`- ${gap}`);
    } else {
      lines.push('- O modelo não apontou lacunas; isso não garante que o conteúdo esteja completo.');
    }
    lines.push('');

    const warnings = safeArray(study.warnings).map((warning) => safeText(warning)).filter(Boolean);
    if (warnings.length) {
      lines.push('## Avisos do modelo', '');
      for (const warning of warnings) lines.push(`- ${warning}`);
      lines.push('');
    }
  }

  if (answer) {
    lines.push('## Resposta à pergunta', '');
    lines.push(safeText(answer.answer, 'não consta no material'), '');
    lines.push(`> Fonte: ${safeText(answer.citation, 'não consta no material')}`, '');
    lines.push(`Fundamentada no material: ${answer.grounded === true ? 'sim' : 'não'}`, '');
    const warnings = safeArray(answer.warnings).map((warning) => safeText(warning)).filter(Boolean);
    if (warnings.length) {
      for (const warning of warnings) lines.push(`- ${warning}`);
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function buildStudyJson(payload = {}) {
  const { material = '', study = null, answer = null, createdAt = new Date().toISOString() } = payload;
  return JSON.stringify(
    {
      app: 'EstudoAtivo',
      generatedAt: createdAt,
      notice: 'Conteúdo gerado por IA • rascunho. Revise antes de usar.',
      material,
      study,
      answer
    },
    null,
    2
  );
}

export function buildHistoryMarkdown(entries) {
  const items = Array.isArray(entries) ? entries : [];
  const lines = ['# EstudoAtivo — histórico da sessão', '', `Exportado em: ${formatDateTime(new Date().toISOString())}`, ''];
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
      app: 'EstudoAtivo',
      exportedAt: new Date().toISOString(),
      notice: 'Histórico local. Nenhuma chave de API é armazenada aqui.',
      entries: Array.isArray(entries) ? entries : []
    },
    null,
    2
  );
}

export function exportFileName(extension, date = new Date()) {
  return `estudo-ativo-${dateStamp(date)}.${extension}`;
}
