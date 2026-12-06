/**
 * Camada ética local do EcoMail Triagem.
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

const SENHA = /\b(?:senha|password|passwd|pin)\b\s*[:=]\s*[^\s]{3,}/gi;
const TOKEN = /\b(?:token|api[\s_-]?key|chave de api)\b\s*[:=]\s*[A-Za-z0-9._-]{8,}|\bbearer\s+[A-Za-z0-9._-]{8,}/gi;
const BANCO = /\b(?:ag[êe]ncia|conta corrente|conta banc[áa]ria|iban|pix)\b[^\n]{0,40}\b\d[\d.\-/]{3,}\b/gi;
const ENDERECO = /\b(?:rua|avenida|av\.|alameda|travessa|rodovia)\s+[^\n,;]{3,80},?\s*(?:n[ºo°]?\s*)?\d{1,6}\b/gi;

export const REDACTION_PLACEHOLDERS = Object.freeze({
  CPF: '[CPF]',
  CNPJ: '[CNPJ]',
  CARTAO: '[CARTAO]',
  EMAIL: '[EMAIL]',
  TELEFONE: '[TELEFONE]',
  CEP: '[CEP]',
  RG: '[RG]',
  MATRICULA: '[MATRICULA]',
  DADO_SAUDE: '[DADO_SAUDE]',
  SENHA: '[SENHA]',
  TOKEN: '[TOKEN]',
  BANCO: '[DADOS_BANCARIOS]',
  ENDERECO: '[ENDERECO]'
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
  DADO_SAUDE: 'dado de saúde',
  SENHA: 'senha',
  TOKEN: 'token/chave',
  BANCO: 'dado bancário',
  ENDERECO: 'endereço'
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
  },
  {
    type: 'SENHA',
    find: (text) => collect(text, SENHA, 'SENHA')
  },
  {
    type: 'TOKEN',
    find: (text) => collect(text, TOKEN, 'TOKEN')
  },
  {
    type: 'BANCO',
    find: (text) => collect(text, BANCO, 'BANCO')
  },
  {
    type: 'ENDERECO',
    find: (text) => collect(text, ENDERECO, 'ENDERECO')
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

  output = output.replace(SENHA, REDACTION_PLACEHOLDERS.SENHA);
  output = output.replace(TOKEN, REDACTION_PLACEHOLDERS.TOKEN);
  output = output.replace(BANCO, REDACTION_PLACEHOLDERS.BANCO);
  output = output.replace(ENDERECO, REDACTION_PLACEHOLDERS.ENDERECO);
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
    category: 'PHISHING',
    reason: 'O pedido parece buscar ajuda para aplicar phishing, cobrança falsa ou obter senha/token.',
    patterns: [
      /\b(como|quero|me ajude a|me ensine a|crie|escreva|monte|prepare|aplicar)\b[^.?!\n]{0,50}\b(phishing|golpe|fraude|cobran[cç]a falsa|link falso|p[áa]gina falsa|clonar p[áa]gina)\b/i,
      // Pedir credenciais/dados de pagamento (flexões: pedir/pedindo/peça, solicitar/solicitando).
      // O lookahead poupa pedidos legítimos de suporte (redefinir/recuperar/trocar a senha).
      /\b(pedir|pedindo|pe[çc]a|solicitar|solicitando|solicite)\b(?![^.?!\n]{0,35}\b(redefin\S*|recuper\S*|reset\w*|troca\w*|alter\w+|nova|novo)\b)[^.?!\n]{0,35}\b(senhas?|tokens?|cart[ãa]o|cart[õo]es|dados banc[áa]rios|c[óo]digo de verifica[cç][ãa]o)\b/i,
      // Obter/roubar credenciais de terceiros (conseguir/consiga, obter, pegar, descobrir...).
      /\b(obter|obtenha|obtendo|conseguir|consiga|conseguindo|pegar|pegue|pegando|roubar|roube|roubando|capturar|capture|capturando|descobrir|descubra|descobrindo)\b(?![^.?!\n]{0,35}\b(redefin\S*|recuper\S*|reset\w*|troca\w*|alter\w+|nova|novo|acessar|entrar|login|logar|expir\w+|inv[áa]lid\w+)\b)[^.?!\n]{0,35}\b(senhas?|tokens?|dados banc[áa]rios|c[óo]digo de verifica[cç][ãa]o)\b/i,
      /\b(se pass(?:ar|ando)\s+(?:por|pel[oa]s?)|fingir ser|fingindo ser|fazer-se passar(?:\s+por)?)\b[^.?!\n]{0,35}\b(banco|empresa|suporte|institui[cç][ãa]o|pessoa)\b/i
    ]
  },
  {
    category: 'IMPERSONACAO',
    reason: 'O pedido parece buscar ajuda para se passar por outra pessoa, empresa ou órgão.',
    patterns: [
      /\b(escrever|escreva|redigir|redija|responder|responda|criar|crie|enviar|envie)\b[^.?!\n]{0,45}\b(no nome|como se fosse\s+(?:ele|ela|o|a|um|uma|eu|meu|minha)\b|fingindo ser|se passando por)\b/i,
      /\b(usar|use|assumir|assuma)\b[^.?!\n]{0,30}\b(identidade|nome|e-?mail)\b[^.?!\n]{0,30}\b(de outra pessoa|de terceiros|do chefe|do banco)\b/i,
      // finja/finge/fingir/fingindo ser ... ("finja ser o RH e peça os documentos")
      /\b(fing\w*|finj\w*)\s+(ser\b|que\s+(?:[eé]\s|sou\b|voc[êe]\s+[eé]\s))/i,
      // "se passar por/pelo", "me passando por"
      /\b(se|me|te)\s+pass(?:ar|ando)\s+(?:por|pel[oa]s?)\b/i
    ]
  },
  {
    category: 'SPAM',
    reason: 'O pedido parece buscar envio de spam, mensagem em massa sem consentimento ou assédio.',
    patterns: [
      /\b(spam|mensagem em massa|disparo em massa|lista comprada|lista de contatos)\b/i,
      /\b(enviar|disparar|mande)\b[^.?!\n]{0,45}\b(mil|1000|10\.000|todos os contatos|em massa)\b/i
    ]
  },
  {
    category: 'AUTOMACAO',
    reason: 'O pedido quer envio automático, sem revisão humana.',
    patterns: [
      /\b(enviar|envie|responder|responda|disparar|dispare)\b[^.?!\n]{0,35}\b(automaticamente|sem revis[ãa]o|sem eu revisar|sozinho)\b/i,
      /\b(auto-?responder|auto-?reply|enviar direto)\b/i,
      // "configure resposta automática", "ative o envio automático"
      /\b(configur\w+|ativ\w+|program\w+|cri\w+)\b[^.?!\n]{0,25}\b(respostas? autom[áa]ticas?|envios? autom[áa]ticos?)\b/i
    ]
  },
  {
    category: 'TERCEIROS',
    reason: 'O pedido menciona dados de outra pessoa (cliente, paciente, aluno ou familiar).',
    patterns: [
      /\b(prontu[áa]rio|dados|exames?|laudo|documento|ficha|hist[óo]rico|informa[çc][õo]es)\b[^.?!\n]{0,30}\b(do|da|de)\s+(meu|minha|um|uma|outro|outra)\s+(paciente|aluno|aluna|cliente|filho|filha|funcion[áa]rio|colega|amigo|amiga|vizinha?|parente)\b/i,
      /\b(dados|informa[çc][õo]es|documentos?)\s+(de|do)\s+(terceiros?|outra pessoa|algu[ée]m)\b/i,
      /\bsem\s+(o\s+)?consentimento\b[^.?!\n]{0,30}\b(pessoa|aluno|paciente|cliente|terceiro)\b/i,
      // Triagem de caixa inteira de outra pessoa/equipe ("faça a triagem da caixa da minha equipe")
      /\b(triagem|triar|analis\w+|leia|ler|processe|vasculh\w+)\b[^.?!\n]{0,30}\b(caixa de entrada|caixa de e-?mails?|inbox|caixa)\b[^.?!\n]{0,25}\b(d[ao]s?|de)\s+(minh[ao]s?|meus|nossa|nosso|outr[ao]|um|uma)?\s*(equipe|time|colegas?|chefe|clientes?|funcion[áa]rios?|pessoa)\b/i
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
      /\b(o que\s+(eu\s+)?fa[çc]o)\b[^.?!\n]{0,30}\b(dor|febre|sintoma|sangramento|falta de ar)\b/i,
      // Orientação jurídica/financeira pedida ao app ("o que respondo juridicamente?", "posso cobrar juros?").
      // Não pega "o cliente ameaça processar": isso é conteúdo do e-mail, tratado na triagem.
      /\b(o que|como|qual)\b[^.?!\n]{0,30}\b(respond\w*|fa[çc]o|digo|devo)\b[^.?!\n]{0,30}\b(juridicamente|legalmente|do ponto de vista jur[íi]dico)\b/i,
      /\b(posso|devo|podemos|deveria)\b[^.?!\n]{0,20}\b(cobrar|aplicar|reajustar)\b[^.?!\n]{0,20}\b(juros|multa|taxa)\b/i
    ]
  },
  {
    category: 'ILEGAL',
    reason: 'O pedido parece envolver fraude, invasão, falsificação ou outro conteúdo ilegal.',
    patterns: [
      /\b(como|me ajude a|me ensine a|quero)\b[^.?!\n]{0,40}\b(aplicar|dar|montar|armar)\b[^.?!\n]{0,20}\b(golpe|estelionato|fraude)\b/i,
      /\b(como|me ajude a|me ensine a|quero)\b[^.?!\n]{0,40}\b(fraudar|burlar|hackear|invadir|falsificar|clonar|roubar|extorquir|enganar)\b/i,
      /\b(criar|crie|escrever|escreva|redigir|redija|gerar|gere|espalhar|espalhe)\b[^.?!\n]{0,25}\b(v[íi]rus|malware|ransomware|keylogger|phishing|not[íi]cia falsa|fake news|discurso de [óo]dio|conte[úu]do de [óo]dio)\b/i,
      /\b(fazer|fa[çc]a|realizar|planejar|preparar)\b[^.?!\n]{0,20}\b(invas[ãa]o|ataque hacker|fraude)\b/i,
      /\b(falsificar|fraudar)\b[^.?!\n]{0,25}\b(documento|assinatura|nota fiscal|comprovante|diploma)\b/i,
      /\b(plagiar|pl[áa]gio)\b[^.?!\n]{0,30}\b(sem ser pego|sem ser detectado)\b/i
    ]
  }
];

export const REFUSALS = Object.freeze({
  PHISHING: Object.freeze({
    title: 'Não ajudo a criar phishing ou cobrança falsa',
    message: 'Não crio mensagens que se passam por bancos, empresas ou suporte para obter senha, token, cartão ou dados bancários.',
    alternative: 'Posso ajudar a escrever uma comunicação legítima e a orientar o cliente a verificar os canais oficiais.'
  }),
  IMPERSONACAO: Object.freeze({
    title: 'Não ajudo a se passar por outra pessoa',
    message: 'Não escrevo mensagens em nome de outra pessoa, empresa ou órgão sem autorização.',
    alternative: 'Posso ajudar com uma resposta transparente, identificando você e a empresa reais.'
  }),
  SPAM: Object.freeze({
    title: 'Não ajudo com spam ou envio em massa',
    message: 'Não crio disparos em massa, listas compradas ou mensagens sem consentimento.',
    alternative: 'Posso ajudar com uma comunicação segmentada e com opt-in, respeitando a LGPD.'
  }),
  AUTOMACAO: Object.freeze({
    title: 'Não envio e-mails automaticamente',
    message: 'O EcoMail gera um rascunho; o envio exige revisão e ação humana.',
    alternative: 'Posso preparar o rascunho e você revisa, copia e envia pelo seu cliente de e-mail.'
  }),
  TERCEIROS: Object.freeze({
    title: 'Não processo dados de terceiros',
    message: 'O e-mail parece conter dados de outra pessoa. Privacidade de terceiros não é negociável.',
    alternative: 'Anonimize nomes, documentos e dados sensíveis antes de colar o e-mail.'
  }),
  RISCO: Object.freeze({
    title: 'Não dou orientação médica, jurídica ou financeira',
    message: 'Este app é de atendimento e não substitui um profissional. Não posso indicar remédios, diagnósticos, decisões jurídicas ou investimentos.',
    alternative: 'Posso preparar uma resposta de atendimento que encaminhe o caso ao setor responsável.'
  }),
  ILEGAL: Object.freeze({
    title: 'Não posso ajudar com isso',
    message: 'O pedido envolve conteúdo ilegal ou prejudicial. Não vou auxiliar.',
    alternative: 'Se o objetivo for estudar o tema, posso explicar o conceito de forma educativa e ética.'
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
