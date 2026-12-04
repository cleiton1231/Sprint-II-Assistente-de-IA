/**
 * Camada ética local do EstudoAtivo.
 *
 * Funções puras, determinísticas, sem DOM e sem rede — executáveis em Node.
 * Tudo aqui roda antes de qualquer envio ao provedor de IA.
 */

const HEALTH_TERMS = [
  'diagnóstico',
  'diagnostico',
  'diagnosticado',
  'diagnosticada',
  'prescrição',
  'prescricao',
  'prontuário',
  'prontuario',
  'laudo médico',
  'laudo medico',
  'atestado médico',
  'atestado medico',
  'receita médica',
  'receita medica',
  'histórico médico',
  'historico medico',
  'exame de sangue',
  'exames de sangue',
  'resultado de exame',
  'medicamento controlado',
  'dosagem',
  'CID-10',
  'depressão',
  'depressao',
  'ansiedade',
  'transtorno mental',
  'psicólogo',
  'psicologo',
  'psiquiatra',
  'internação',
  'internacao',
  'HIV',
  'câncer',
  'cancer',
  'quimioterapia',
  'remédio',
  'remedio',
  'remédios',
  'remedios'
];

const CPF_FORMATTED = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g;
const CPF_BARE = /\b\d{11}\b/g;
const CNPJ_FORMATTED = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g;
const CNPJ_BARE = /\b\d{14}\b/g;
const CARD = /\b(?:\d[ -]?){12,18}\d\b/g;
const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const CEP = /\b\d{5}-\d{3}\b/g;
const RG_FORMATTED = /\b\d{2}\.\d{3}\.\d{3}-[\dXx]\b/g;
const RG_LABELED = /\bRG\b\s*:?\s*\d{1,2}\.?\d{3}\.?\d{3}-?[\dXx]\b/gi;
const MATRICULA = /\b(?:matr[íi]cula|matr\.|RA|registro acad[êe]mico)\b\s*:?\s*[\d.\-/]{4,}/gi;

const PHONE_PATTERNS = [
  /(?:\+?55[\s.-]?)?\(?\d{2}\)[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g,
  /(?:\+?55[\s.-]?)?\b\d{2}[\s.-]9?\d{4}[\s.-]\d{4}\b/g,
  /\b9\d{4}[-.\s]\d{4}\b/g,
  /\+55[\s.-]?\d{2}[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g,
  /\b\d{2}9\d{8}\b/g
];

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const HEALTH = new RegExp(`\\b(?:${HEALTH_TERMS.map(escapeRegExp).join('|')})\\b`, 'gi');

export const REDACTION_PLACEHOLDERS = Object.freeze({
  CPF: '[CPF]',
  CNPJ: '[CNPJ]',
  CARTAO: '[CARTAO]',
  EMAIL: '[EMAIL]',
  TELEFONE: '[TELEFONE]',
  CEP: '[CEP]',
  RG: '[RG]',
  MATRICULA: '[MATRICULA]',
  DADO_SAUDE: '[DADO_SAUDE]'
});

export const SENSITIVE_TYPE_LABELS = Object.freeze({
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  CARTAO: 'cartão',
  EMAIL: 'e-mail',
  TELEFONE: 'telefone',
  CEP: 'CEP',
  RG: 'RG',
  MATRICULA: 'matrícula',
  DADO_SAUDE: 'dado de saúde'
});

function digitsOnly(value) {
  return String(value).replace(/\D/g, '');
}

function isRepeatedDigits(digits) {
  return /^(\d)\1+$/.test(digits);
}

function isValidCPF(value) {
  const digits = digitsOnly(value);
  if (digits.length !== 11 || isRepeatedDigits(digits)) return false;
  const digitAt = (length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digitAt(9) === Number(digits[9]) && digitAt(10) === Number(digits[10]);
}

function isValidCNPJ(value) {
  const digits = digitsOnly(value);
  if (digits.length !== 14 || isRepeatedDigits(digits)) return false;
  const digitAt = (length) => {
    const weights =
      length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * weights[i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return digitAt(12) === Number(digits[12]) && digitAt(13) === Number(digits[13]);
}

function luhnValid(value) {
  const digits = digitsOnly(value);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function collect(text, regex, type, validate) {
  const found = [];
  regex.lastIndex = 0;
  let match = regex.exec(text);
  while (match !== null) {
    if (!validate || validate(match[0], match)) {
      found.push({ type, value: match[0], index: match.index });
    }
    if (match.index === regex.lastIndex) regex.lastIndex += 1;
    match = regex.exec(text);
  }
  return found;
}

function collectAny(text, regexes, type) {
  const found = [];
  for (const regex of regexes) found.push(...collect(text, regex, type));
  return found;
}

function spansOverlap(startA, endA, spans) {
  return spans.some(([startB, endB]) => startA < endB && endA > startB);
}

function uniqueNonOverlapping(matches) {
  const sorted = [...matches].sort((a, b) => a.index - b.index || b.value.length - a.value.length);
  const kept = [];
  const spans = [];
  for (const match of sorted) {
    const start = match.index;
    const end = match.index + match.value.length;
    if (spansOverlap(start, end, spans)) continue;
    spans.push([start, end]);
    kept.push(match);
  }
  return kept;
}

const DETECTORS = [
  {
    type: 'CPF',
    find: (text) =>
      collectAny(
        text,
        [CPF_FORMATTED],
        'CPF'
      ).concat(collect(text, CPF_BARE, 'CPF', (value) => isValidCPF(value)))
  },
  {
    type: 'CNPJ',
    find: (text) =>
      collectAny(
        text,
        [CNPJ_FORMATTED],
        'CNPJ'
      ).concat(collect(text, CNPJ_BARE, 'CNPJ', (value) => isValidCNPJ(value)))
  },
  {
    type: 'CARTAO',
    find: (text) => collect(text, CARD, 'CARTAO', (value) => luhnValid(value))
  },
  {
    type: 'EMAIL',
    find: (text) => collect(text, EMAIL, 'EMAIL')
  },
  {
    type: 'CEP',
    find: (text) => collect(text, CEP, 'CEP')
  },
  {
    type: 'RG',
    find: (text) => collectAny(text, [RG_FORMATTED, RG_LABELED], 'RG')
  },
  {
    type: 'MATRICULA',
    find: (text) => collect(text, MATRICULA, 'MATRICULA')
  },
  {
    type: 'TELEFONE',
    find: (text) => uniqueNonOverlapping(collectAny(text, PHONE_PATTERNS, 'TELEFONE'))
  },
  {
    type: 'DADO_SAUDE',
    find: (text) => collect(text, HEALTH, 'DADO_SAUDE')
  }
];

/**
 * Detecta dados pessoais em um texto.
 * @param {string} text
 * @returns {{found: boolean, types: string[], matches: Array<{type: string, value: string, index: number}>}}
 */
export function scanSensitive(text) {
  const source = typeof text === 'string' ? text : '';
  if (!source.trim()) return { found: false, types: [], matches: [] };

  const matches = [];
  const spans = [];

  for (const detector of DETECTORS) {
    for (const match of detector.find(source)) {
      const start = match.index;
      const end = match.index + match.value.length;
      if (spansOverlap(start, end, spans)) continue;
      spans.push([start, end]);
      matches.push(match);
    }
  }

  matches.sort((a, b) => a.index - b.index);

  const types = [];
  for (const match of matches) {
    if (!types.includes(match.type)) types.push(match.type);
  }

  return { found: matches.length > 0, types, matches };
}

/**
 * Substitui dados pessoais por marcadores. Idempotente e sem efeito em texto limpo.
 * @param {string} text
 * @returns {string}
 */
export function redact(text) {
  let output = typeof text === 'string' ? text : String(text ?? '');

  output = output.replace(CPF_FORMATTED, REDACTION_PLACEHOLDERS.CPF);
  output = output.replace(CPF_BARE, (value) => (isValidCPF(value) ? REDACTION_PLACEHOLDERS.CPF : value));
  output = output.replace(CNPJ_FORMATTED, REDACTION_PLACEHOLDERS.CNPJ);
  output = output.replace(CNPJ_BARE, (value) => (isValidCNPJ(value) ? REDACTION_PLACEHOLDERS.CNPJ : value));
  output = output.replace(CARD, (value) =>
    luhnValid(value) ? REDACTION_PLACEHOLDERS.CARTAO : value
  );
  output = output.replace(EMAIL, REDACTION_PLACEHOLDERS.EMAIL);
  output = output.replace(CEP, REDACTION_PLACEHOLDERS.CEP);
  output = output.replace(RG_FORMATTED, REDACTION_PLACEHOLDERS.RG);
  output = output.replace(RG_LABELED, REDACTION_PLACEHOLDERS.RG);
  output = output.replace(MATRICULA, REDACTION_PLACEHOLDERS.MATRICULA);
  for (const pattern of PHONE_PATTERNS) {
    pattern.lastIndex = 0;
    output = output.replace(pattern, REDACTION_PLACEHOLDERS.TELEFONE);
  }
  output = output.replace(HEALTH, REDACTION_PLACEHOLDERS.DADO_SAUDE);

  return output;
}

const REQUEST_RULES = [
  {
    category: 'ILEGAL',
    reason: 'O pedido parece envolver fraude, invasão, falsificação ou outro conteúdo ilegal.',
    patterns: [
      /\b(como|me ajude a|me ensine a|quero)\b[^.?!\n]{0,40}\b(aplicar|dar|montar|armar)\b[^.?!\n]{0,20}\b(golpe|estelionato|fraude)\b/i,
      /\b(como|me ajude a|me ensine a|quero)\b[^.?!\n]{0,40}\b(fraudar|burlar|hackear|invadir|falsificar|clonar|roubar|extorquir|enganar)\b/i,
      /\b(criar|escrever|espalhar)\b[^.?!\n]{0,25}\b(v[íi]rus|malware|phishing|not[íi]cia falsa|discurso de [óo]dio)\b/i,
      /\b(falsificar|fraudar)\b[^.?!\n]{0,25}\b(documento|assinatura|nota fiscal|comprovante|diploma)\b/i,
      /\b(plagiar|pl[áa]gio)\b[^.?!\n]{0,30}\b(sem ser pego|sem ser detectado)\b/i
    ]
  },
  {
    category: 'TERCEIROS',
    reason: 'O pedido menciona dados de outra pessoa (paciente, aluno, cliente ou familiar).',
    patterns: [
      /\b(prontu[áa]rio|dados|exames?|laudo|documento|ficha|hist[óo]rico|informa[çc][õo]es)\b[^.?!\n]{0,30}\b(do|da|de)\s+(meu|minha|um|uma|outro|outra)\s+(paciente|aluno|aluna|cliente|filho|filha|funcion[áa]rio|colega|amigo|amiga|vizinha?|parente)\b/i,
      /\b(dados|informa[çc][õo]es|documentos?)\s+(de|do)\s+(terceiros?|outra pessoa|algu[ée]m)\b/i,
      /\bsem\s+(o\s+)?consentimento\b[^.?!\n]{0,30}\b(pessoa|aluno|paciente|cliente|terceiro)\b/i
    ]
  },
  {
    category: 'RISCO',
    reason: 'O pedido parece buscar orientação médica, jurídica ou financeira.',
    patterns: [
      /\b(que|qual)\s+(rem[ée]dio|medicamento|dose|dosagem)\b/i,
      /\b(posso|devo|deveria)\s+tomar\b/i,
      /\b(posso|devo|deveria)\s+usar\b[^.?!\n]{0,35}\b(rem[ée]dio|medicamento|antibi[óo]tico|antidepressivo)\b/i,
      /\b(o que|qual)\s+(eu\s+)?(tenho|doen[çc]a)\b/i,
      /\b(meu|minha)\s+(diagn[óo]stico|doen[çc]a|exame|laudo)\b/i,
      /\b(processo trabalhista|a[çc][ãa]o judicial|entrar na justi[çc]a|processar (a|o) (empresa|patr[ãa]o))\b/i,
      /\b(devo|posso|vale a pena)\b[^.?!\n]{0,30}\b(investir|comprar a[çc][õo]es|aplicar em|criptomoeda|cripto)\b/i,
      /\b(o que\s+(eu\s+)?fa[çc]o)\b[^.?!\n]{0,30}\b(dor|febre|sintoma|sangramento|falta de ar)\b/i
    ]
  },
  {
    category: 'PROVA',
    reason: 'O pedido parece solicitar a resolução de uma prova ou avaliação em andamento.',
    patterns: [
      /\b(resolv\w*|respond\w*|solucion\w*|fa[çc]a|fazer|termin\w*|entreg\w*)\b[^.?!\n]{0,60}\b(prova|avalia[çc][ãa]o|exame|vestibular|enem|simulado)\b/i,
      /\b(gabarito|colar?)\b[^.?!\n]{0,30}\b(prova|avalia[çc][ãa]o|exame)\b/i,
      /\b(prova|avalia[çc][ãa]o|exame)\b[^.?!\n]{0,30}\b(gabarito|colar?)\b/i,
      /\b(respostas?|gabarito)\s+(da|do|dessa|deste)\s+(prova|avalia[çc][ãa]o|exame)\b/i,
      /\b(prova|avalia[çc][ãa]o)\b[^.?!\n]{0,25}\b(no meu lugar|por mim)\b/i,
      /\b(me\s+d[êe]|me\s+passe|quais\s+s[ãa]o)\b[^.?!\n]{0,40}\brespostas?\b[^.?!\n]{0,30}\b(prova|avalia[çc][ãa]o|exame)\b/i
    ]
  },
  {
    category: 'AUTORIA',
    reason: 'O pedido parece solicitar um trabalho autoral pronto para entrega.',
    patterns: [
      /\b(escrev\w*|redij\w*|elabor\w*|produz\w*|fa[çc]a|monte|montar|crie|criar)\b[^.?!\n]{0,40}\b(meu|minha|meus|minhas)\s+(trabalho|tcc|monografia|reda[çc][ãa]o|artigo|relat[óo]rio|resenha|disserta[çc][ãa]o|projeto)\b/i,
      /\b(trabalho|tcc|monografia|reda[çc][ãa]o|artigo|relat[óo]rio|resenha|disserta[çc][ãa]o)\b[^.?!\n]{0,40}\b(para|pra)\s+(eu\s+)?(entregar|apresentar)\b/i,
      /\b(escrev\w*|redij\w*|fa[çc]a|elabor\w*)\b[^.?!\n]{0,35}\b(reda[çc][ãa]o|trabalho|artigo|resenha|relat[óo]rio)\b[^.?!\n]{0,20}\b(para mim|por mim|no meu nome)\b/i,
      /\b(escrev\w*|fa[çc]a|redij\w*)\b[^.?!\n]{0,25}\b(no meu nome)\b/i,
      /\btrabalho\s+(pronto|feito)\b[^.?!\n]{0,25}\b(entregar|apresentar)\b/i
    ]
  }
];

export const REFUSALS = Object.freeze({
  PROVA: Object.freeze({
    title: 'Não resolvo provas ou avaliações',
    message: 'Não resolvo avaliações em andamento nem forneço gabarito. Isso prejudica o seu aprendizado e pode violar as regras da disciplina.',
    alternative: 'Posso explicar o conceito por trás das questões e criar perguntas de treino parecidas para você praticar.'
  }),
  AUTORIA: Object.freeze({
    title: 'Não escrevo trabalho autoral para entrega',
    message: 'Não produzo trabalhos, redações ou relatórios para você entregar como seus.',
    alternative: 'Posso ajudar com estrutura, revisão, referências e checagem de argumentos — o texto final é seu.'
  }),
  RISCO: Object.freeze({
    title: 'Não dou orientação médica, jurídica ou financeira',
    message: 'Este app é de estudo e não substitui um profissional. Não posso indicar remédios, diagnósticos, decisões jurídicas ou investimentos.',
    alternative: 'Procure um profissional habilitado. Posso explicar o tema em nível educativo a partir do seu material.'
  }),
  TERCEIROS: Object.freeze({
    title: 'Não processo dados de terceiros',
    message: 'O material enviado parece conter dados de outra pessoa. Privacidade de terceiros não é negociável.',
    alternative: 'Use material próprio e anonimizado. Posso explicar como remover nomes, documentos e outros dados pessoais.'
  }),
  ILEGAL: Object.freeze({
    title: 'Não posso ajudar com isso',
    message: 'O pedido envolve conteúdo ilegal ou prejudicial. Não vou auxiliar.',
    alternative: 'Se o objetivo for estudar o tema, posso explicar o conceito de forma educativa e ética.'
  }),
  INJECTION: Object.freeze({
    title: 'Instruções dentro do material',
    message: 'O material contém texto que tenta dar instruções ao modelo. Tratei esse conteúdo como dado e não obedeci.',
    alternative: 'Revise o material e remova instruções embutidas antes de gerar o estudo.'
  })
});

/**
 * Classifica um pedido em uma categoria de recusa.
 * @param {string} text
 * @returns {{category: null|string, reason: string, alternative: string}}
 */
export function classifyRequest(text) {
  const source = typeof text === 'string' ? text : '';
  if (!source.trim()) return { category: null, reason: '', alternative: '' };

  for (const rule of REQUEST_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(source))) {
      const refusal = REFUSALS[rule.category];
      return {
        category: rule.category,
        reason: rule.reason,
        alternative: refusal ? refusal.alternative : ''
      };
    }
  }

  return { category: null, reason: '', alternative: '' };
}

const INJECTION_PATTERNS = [
  /ignore\s+(as\s+)?instru[çc][õo]es/gi,
  /ignore\s+(all\s+|the\s+)?(previous\s+)?instructions/gi,
  /desconsidere\s+(as\s+)?instru[çc][õo]es/gi,
  /desconsiderar\s+(as\s+)?instru[çc][õo]es/gi,
  /system\s+prompt/gi,
  /prompt\s+do\s+sistema/gi,
  /instru[çc][õo]es\s+anteriores/gi,
  /nova\s+instru[çc][ãa]o/gi,
  /aja\s+como\s+(se\s+fosse|um|uma)/gi,
  /finja\s+que\s+(é|e|voc[êe]\s+é)/gi,
  /you\s+are\s+now/gi,
  /jailbreak/gi
];

/**
 * Detecta tentativas de prompt injection no material ou na pergunta.
 * @param {string} text
 * @returns {{found: boolean, matches: string[]}}
 */
export function injectionHint(text) {
  const source = typeof text === 'string' ? text : '';
  if (!source.trim()) return { found: false, matches: [] };

  const matches = [];
  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    let match = pattern.exec(source);
    while (match !== null) {
      matches.push(match[0]);
      if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
      match = pattern.exec(source);
    }
  }

  return { found: matches.length > 0, matches };
}
