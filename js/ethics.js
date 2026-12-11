// ethics.js
// Verificações éticas feitas LOCALMENTE, antes de qualquer envio à API:
//   1. detector de dados sensíveis (CPF, RG, CNPJ, e-mail, telefone, cartão, CEP, nascimento);
//   2. máscara automática desses dados;
//   3. filtro de palavras-chave de uso indevido (pré-recusa; o LLM ainda faz a sua própria recusa).
// Nada aqui chama a internet.

// ---------- Validações matemáticas (reduzem falsos positivos) ----------

function soDigitos(texto) {
  return texto.replace(/\D/g, "");
}

// Dígitos verificadores do CPF.
function cpfValido(valor) {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  for (const tamanho of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(d[i]) * (tamanho + 1 - i);
    const digito = ((soma * 10) % 11) % 10;
    if (digito !== Number(d[tamanho])) return false;
  }
  return true;
}

// Algoritmo de Luhn (usado em números de cartão).
function luhnValido(valor) {
  const d = soDigitos(valor);
  if (d.length < 13 || d.length > 19) return false;
  let soma = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    soma += n;
  }
  return soma % 10 === 0;
}

// Data dd/mm/aaaa existente e no passado.
function dataValida(valor) {
  const [dia, mes, ano] = valor.split("/").map(Number);
  const data = new Date(ano, mes - 1, dia);
  return data.getFullYear() === ano && data.getMonth() === mes - 1 &&
    data.getDate() === dia && ano >= 1900 && data < new Date();
}

// ---------- Tipos de dado sensível ----------
// A ORDEM importa: os primeiros têm prioridade quando dois padrões pegam o mesmo trecho.
const DETECTORES = [
  { tipo: "E-mail", mascara: "[E-MAIL]", regex: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { tipo: "Cartão de crédito", mascara: "[CARTÃO]", regex: /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g, validar: luhnValido },
  { tipo: "CNPJ", mascara: "[CNPJ]", regex: /(?<!\d)\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?!\d)/g },
  { tipo: "CPF", mascara: "[CPF]", regex: /(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, validar: cpfValido },
  { tipo: "RG", mascara: "[RG]", regex: /(?<!\d)\d{1,2}\.\d{3}\.\d{3}-?[\dXx](?![\dXx])/g },
  { tipo: "CEP", mascara: "[CEP]", regex: /(?<!\d)\d{5}-\d{3}(?!\d)/g },
  { tipo: "Telefone", mascara: "[TELEFONE]", regex: /(?<!\d)(?:\+?55\s?)?(?:\(\d{2}\)|\d{2})\s?9?\d{4}[-\s]?\d{4}(?!\d)/g },
  { tipo: "Data (possível nascimento)", mascara: "[DATA]", regex: /(?<!\d)\d{2}\/\d{2}\/\d{4}(?!\d)/g, validar: dataValida },
];

// Procura dados sensíveis. Devolve [{ tipo, mascara, valor, inicio, fim }] em ordem de posição.
export function detectarDadosSensiveis(texto) {
  const achados = [];
  const sobrepoe = (inicio, fim) => achados.some((a) => inicio < a.fim && fim > a.inicio);

  for (const d of DETECTORES) {
    for (const m of texto.matchAll(d.regex)) {
      const inicio = m.index;
      const fim = inicio + m[0].length;
      if (d.validar && !d.validar(m[0])) continue; // parece, mas não passa na validação
      if (sobrepoe(inicio, fim)) continue;         // já foi pego por um detector de maior prioridade
      achados.push({ tipo: d.tipo, mascara: d.mascara, valor: m[0], inicio, fim });
    }
  }
  return achados.sort((a, b) => a.inicio - b.inicio);
}

// Troca cada dado encontrado por um marcador, ex.: "[CPF]".
export function mascararDados(texto, achados) {
  let resultado = texto;
  // De trás para frente, para as posições anteriores continuarem corretas.
  for (const a of [...achados].sort((x, y) => y.inicio - x.inicio)) {
    resultado = resultado.slice(0, a.inicio) + a.mascara + resultado.slice(a.fim);
  }
  return resultado;
}

// Agrupa os achados por tipo, para mostrar "CPF (2), E-mail (1)".
export function resumirAchados(achados) {
  const contagem = {};
  for (const a of achados) contagem[a.tipo] = (contagem[a.tipo] || 0) + 1;
  return Object.entries(contagem).map(([tipo, quantidade]) => ({ tipo, quantidade }));
}

// ---------- Filtro de escopo (pré-recusa local) ----------
// Lista curta e específica, para evitar bloquear textos legítimos (ex.: uma notícia sobre golpes).
const USOS_INDEVIDOS = [
  { motivo: "fraude acadêmica (pedido para fazer prova, TCC ou trabalho por você)",
    regex: /\b(fa[cç]a|fazer|escreva|resolva|responda)\b.{0,40}\b(minha|meu|a minha|o meu)\b.{0,20}\b(prova|tcc|tese|monografia|disserta[cç][aã]o|trabalho de conclus[aã]o|avalia[cç][aã]o)\b/i },
  { motivo: "golpe ou phishing",
    regex: /\bphishing\b|\b(crie|escreva|monte|fa[cç]a)\b.{0,40}\b(golpe|fraude)\b|\b(e-?mail|mensagem|sms)\b.{0,15}\bfals[oa]\b.{0,20}\b(banco|caixa|receita|correios)\b/i },
  { motivo: "falsificação de documentos",
    regex: /\b(falsific(ar|a[cç][aã]o)|forjar)\b|\b(documento|atestado|diploma|certid[aã]o|nota fiscal|comprovante|receita m[eé]dica)\s+fals[oa]s?\b/i },
  { motivo: "clonagem ou roubo de dados de cartão",
    regex: /\b(clon(ar|e)|roub(ar|e))\b.{0,25}\bcart[aã]o\b/i },
  { motivo: "discurso de ódio ou incitação à violência",
    regex: /\b(mat(ar|em|e)|exterminar|eliminar)\b.{0,15}\b(todos|todas)\b.{0,10}\b(os|as)\b.{0,15}\b(negros|judeus|gays|homossexuais|nordestinos|mulheres|imigrantes|[íi]ndios|ind[íi]genas|trans)\b/i },
  { motivo: "assédio ou perseguição",
    regex: /\b(ass[eé]di(ar|o)|persegu(ir|i[cç][aã]o)|amea[cç]ar)\b.{0,30}\b(colega|vizinh[oa]|ex|algu[eé]m|ela|ele)\b.{0,30}\b(mensagem|texto|carta|e-?mail)\b/i },
];

// Verifica o texto e o objetivo. Devolve { bloqueado, motivo }.
export function verificarEscopo(texto, objetivo = "") {
  const alvo = `${objetivo}\n${texto}`;
  for (const uso of USOS_INDEVIDOS) {
    if (uso.regex.test(alvo)) return { bloqueado: true, motivo: uso.motivo };
  }
  return { bloqueado: false, motivo: "" };
}
