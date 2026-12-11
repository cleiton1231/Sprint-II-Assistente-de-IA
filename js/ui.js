// ui.js
// Tudo que desenha ou mexe na tela: criação segura de elementos, abas, modal,
// mensagens de status/erro, resultado da análise, diff e histórico.
//
// SEGURANÇA: todo texto vindo da IA ou do usuário é inserido com textContent
// (função "criar" abaixo). Este arquivo nunca usa innerHTML com esses dados,
// então HTML malicioso dentro de um texto aparece como texto comum, sem executar.

import { ErroServico } from "./gemini.js?v=5";

// ======================= Criação segura de elementos =======================

// criar("div", { classe: "x", texto: "olá", aoClicar: fn, "aria-label": "..." }, filho1, filho2)
export function criar(tag, opcoes = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [chave, valor] of Object.entries(opcoes)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (chave === "classe") no.className = valor;
    else if (chave === "texto") no.textContent = valor; // textContent: nunca interpreta HTML
    else if (chave.startsWith("ao")) no.addEventListener(chave.slice(2).toLowerCase(), valor); // aoClick -> "click"
    else no.setAttribute(chave, valor === true ? "" : valor);
  }
  for (const filho of filhos) {
    if (filho === null || filho === undefined) continue;
    no.append(typeof filho === "string" ? document.createTextNode(filho) : filho);
  }
  return no;
}

export function esvaziar(no) {
  while (no.firstChild) no.removeChild(no.firstChild);
}

// ======================= Status e erros =======================

// Mensagem de status (região aria-live). Texto vazio limpa.
export function mostrarStatus(no, mensagem) {
  no.textContent = mensagem || "";
}

// Mostra o erro de UM serviço na sua própria área. Os outros serviços não são afetados.
export function mostrarErro(no, erro) {
  if (erro instanceof ErroServico) {
    no.textContent = erro.message; // já vem com o rótulo do serviço + causa
  } else {
    console.error(erro);
    no.textContent = "Ocorreu um erro inesperado. Tente de novo.";
  }
  no.hidden = false;
}

// Mostra uma mensagem de erro já pronta (para casos que não são ErroServico, como "sem texto").
export function mostrarMensagemErro(no, mensagem) {
  no.textContent = mensagem;
  no.hidden = false;
}

export function limparErro(no) {
  no.textContent = "";
  no.hidden = true;
}

// ======================= Abas =======================

// Abas acessíveis: clique e setas do teclado. "aoTrocar(idDaAba)" é opcional.
export function iniciarAbas(listaAbas, aoTrocar) {
  const abas = [...listaAbas.querySelectorAll('[role="tab"]')];

  function selecionar(aba, foco) {
    for (const outra of abas) {
      const ativa = outra === aba;
      outra.setAttribute("aria-selected", String(ativa));
      outra.tabIndex = ativa ? 0 : -1;
      document.getElementById(outra.getAttribute("aria-controls")).hidden = !ativa;
    }
    if (foco) aba.focus();
    if (aoTrocar) aoTrocar(aba.id);
  }

  abas.forEach((aba, i) => {
    aba.addEventListener("click", () => selecionar(aba, false));
    aba.addEventListener("keydown", (e) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (passo) {
        e.preventDefault();
        selecionar(abas[(i + passo + abas.length) % abas.length], true);
      }
      if (e.key === "Home") { e.preventDefault(); selecionar(abas[0], true); }
      if (e.key === "End") { e.preventDefault(); selecionar(abas[abas.length - 1], true); }
    });
  });
}

// ======================= Modal =======================

export function iniciarModal(dialogo, botaoAbrir, botaoFechar) {
  botaoAbrir.addEventListener("click", () => dialogo.showModal());
  botaoFechar.addEventListener("click", () => dialogo.close());
  // clicar fora da caixa (no fundo escurecido) também fecha
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });
}

// Abre o modal sozinho na primeira visita da sessão (flag no sessionStorage).
export function abrirModalNaPrimeiraVisita(dialogo) {
  try {
    if (sessionStorage.getItem("textai.modalVisto")) return;
    sessionStorage.setItem("textai.modalVisto", "1");
  } catch (e) {
    return; // sem sessionStorage: não abre sozinho (o botão do topo continua funcionando)
  }
  dialogo.showModal();
}

// ======================= Alerta de dados sensíveis =======================

export function mostrarAlertaDados(listaEl, resumo) {
  esvaziar(listaEl);
  for (const item of resumo) {
    listaEl.append(criar("li", { texto: `${item.tipo}: ${item.quantidade}` }));
  }
}

// ======================= Diff por palavra =======================

// Compara duas listas de palavras (LCS simples). Devolve [{ tipo, palavra }] com
// tipo "igual", "removido" (só no original) ou "adicionado" (só na revisada).
// Para textos enormes devolve null (a tela mostra sem destaque).
export function diffPalavras(original, revisado) {
  const a = original.split(/\s+/).filter(Boolean);
  const b = revisado.split(/\s+/).filter(Boolean);
  if (a.length * b.length > 4_000_000) return null;

  // tabela[i][j] = tamanho da maior subsequência comum entre a[i..] e b[j..]
  const tabela = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      tabela[i][j] = a[i] === b[j]
        ? tabela[i + 1][j + 1] + 1
        : Math.max(tabela[i + 1][j], tabela[i][j + 1]);
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { ops.push({ tipo: "igual", palavra: a[i] }); i++; j++; }
    else if (tabela[i + 1][j] >= tabela[i][j + 1]) { ops.push({ tipo: "removido", palavra: a[i++] }); }
    else { ops.push({ tipo: "adicionado", palavra: b[j++] }); }
  }
  while (i < a.length) ops.push({ tipo: "removido", palavra: a[i++] });
  while (j < b.length) ops.push({ tipo: "adicionado", palavra: b[j++] });
  return ops;
}

// Desenha uma coluna do comparativo, destacando só o tipo pedido.
function colunaDiff(titulo, ops, textoPuro, destacar) {
  const corpo = criar("p", { classe: "diff-texto" });
  if (!ops) {
    corpo.textContent = textoPuro;
  } else {
    for (const op of ops) {
      if (op.tipo !== "igual" && op.tipo !== destacar) continue; // palavra que não pertence a esta coluna
      const palavra = criar(op.tipo === "igual" ? "span" : destacar === "removido" ? "del" : "ins", { texto: op.palavra });
      corpo.append(palavra, " ");
    }
  }
  return criar("div", { classe: "diff-coluna" }, criar("h4", { texto: titulo }), corpo);
}

// ======================= Resultado da análise =======================

const NOMES_NOTAS = {
  gramatica: "Gramática", repeticao: "Repetição", clareza: "Clareza",
  coesao: "Coesão", adequacao: "Adequação", geral: "Geral",
};

const NOMES_SEVERIDADE = { alta: "Alta", media: "Média", baixa: "Baixa" };

function seloIA() {
  return criar("span", { classe: "selo", texto: "Gerado por IA" });
}

function cartaoNota(chave, item) {
  return criar("div", { classe: "cartao-nota" },
    criar("div", { classe: "linha entre" },
      criar("span", { classe: "rotulo", texto: NOMES_NOTAS[chave] }),
      criar("strong", { classe: "valor", texto: String(item.nota) })),
    criar("meter", { min: 0, max: 100, low: 50, high: 75, optimum: 100, value: item.nota, "aria-label": `${NOMES_NOTAS[chave]}: ${item.nota} de 100` }),
    criar("p", { classe: "comentario", texto: item.comentario }));
}

// Um item da lista de sugestões. O estado da decisão é "pendente", "aceita" ou "ignorada"
// e muda os botões: pendente = Aceitar/Ignorar; aceita = Desfazer; ignorada = Aceitar/Reconsiderar.
function itemProblema(problema, indice, aoDecidir, decisaoInicial) {
  const situacao = criar("span", { classe: "situacao", role: "status" });
  const botoes = criar("div", { classe: "linha quebra" });
  const item = criar("li", { classe: "problema" },
    criar("div", { classe: "linha quebra" },
      criar("span", { classe: `sev sev-${problema.severidade}`, texto: NOMES_SEVERIDADE[problema.severidade] || "Info" }),
      criar("span", { classe: "categoria", texto: problema.categoria })),
    criar("p", {}, criar("del", { texto: problema.trecho }), " → ", criar("ins", { texto: problema.sugestao })),
    criar("p", { classe: "comentario", texto: problema.explicacao }),
    botoes);

  function desenharBotoes(decisao) {
    esvaziar(botoes);
    item.dataset.decisao = decisao;
    const botao = (texto, acao) =>
      criar("button", { type: "button", classe: "secundario pequeno", texto, aoClick: () => decidir(acao) });
    if (decisao === "aceita") botoes.append(botao("Desfazer", "desfazer"));
    else if (decisao === "ignorada") botoes.append(botao("Aceitar", "aceitar"), botao("Reconsiderar", "desfazer"));
    else botoes.append(botao("Aceitar", "aceitar"), botao("Ignorar", "ignorar"));
    botoes.append(situacao);
  }

  // O app aplica a ação no texto final e devolve { decisao, mensagem }.
  function decidir(acao) {
    const r = aoDecidir(indice, acao);
    situacao.textContent = r.mensagem;
    desenharBotoes(r.decisao);
  }

  desenharBotoes(decisaoInicial);
  return item;
}

// Desenha a análise inteira dentro de "alvo".
//   analise: objeto devolvido por analisarTexto()
//   original: texto enviado
//   aoDecidir(indice, acao): acao = "aceitar" | "ignorar" | "desfazer"; o app aplica no texto
//   final e devolve { decisao, mensagem }
//   decisoes: { [indice]: "aceita" | "ignorada" } já tomadas (ao reabrir do histórico)
export function renderizarResultado(alvo, analise, original, aoDecidir, decisoes = {}) {
  esvaziar(alvo);

  // Pedido recusado pelo LLM: não é erro técnico, é a delimitação de escopo funcionando.
  if (!analise.emEscopo) {
    alvo.append(criar("div", { classe: "recusa", role: "alert" },
      criar("h3", { texto: "Pedido fora do escopo do TextAI" }),
      criar("p", { texto: analise.motivoRecusa || "O TextAI só revisa textos existentes e não atende este tipo de pedido." }),
      seloIA()));
    return;
  }

  // Tipo de texto
  alvo.append(criar("div", { classe: "bloco" },
    criar("h3", {}, "Tipo de texto ", seloIA()),
    criar("ul", { classe: "chips" },
      criar("li", {}, criar("strong", { texto: "Categoria: " }), analise.tipoTexto.categoria),
      criar("li", {}, criar("strong", { texto: "Tom: " }), analise.tipoTexto.tom),
      criar("li", {}, criar("strong", { texto: "Público: " }), analise.tipoTexto.publico))));

  // Notas
  const notas = criar("div", { classe: "grade-notas" });
  for (const chave of Object.keys(NOMES_NOTAS)) notas.append(cartaoNota(chave, analise.notas[chave]));
  alvo.append(criar("div", { classe: "bloco" }, criar("h3", {}, "Notas (0 a 100) ", seloIA()), notas));

  // Problemas
  const lista = criar("ul", { classe: "problemas" });
  analise.problemas.forEach((p, i) => lista.append(itemProblema(p, i, aoDecidir, decisoes[i] || "pendente")));
  alvo.append(criar("div", { classe: "bloco" },
    criar("h3", {}, `Problemas e sugestões (${analise.problemas.length}) `, seloIA()),
    analise.problemas.length ? lista : criar("p", { classe: "ajuda", texto: "Nenhum problema relevante encontrado." })));

  // Repetições
  const repeticoes = criar("ul", { classe: "repeticoes" });
  for (const r of analise.repeticoes) {
    repeticoes.append(criar("li", {},
      criar("strong", { texto: r.palavra }), ` (${r.vezes}×) — sinônimos: `,
      criar("span", { texto: r.sinonimos.join(", ") || "nenhum sugerido" })));
  }
  alvo.append(criar("div", { classe: "bloco" },
    criar("h3", {}, "Repetições ", seloIA()),
    analise.repeticoes.length ? repeticoes : criar("p", { classe: "ajuda", texto: "Nenhuma repetição prejudicial." })));

  // Resumo + comparação lado a lado
  const ops = diffPalavras(original, analise.versaoRevisada);
  alvo.append(criar("div", { classe: "bloco" },
    criar("h3", {}, "Comparação: original × revisada ", seloIA()),
    analise.resumoMudancas ? criar("p", { texto: analise.resumoMudancas }) : null,
    criar("div", { classe: "diff" },
      colunaDiff("Original", ops, original, "removido"),
      colunaDiff("Versão revisada", ops, analise.versaoRevisada, "adicionado")),
    criar("p", { classe: "ajuda" }, "Em destaque: palavras removidas (original) e adicionadas (revisada).")));
}

// ======================= Histórico =======================

const NOMES_ORIGEM = { texto: "Texto digitado", ocr: "Foto (OCR)", voz: "Voz (ditado)" };

export function renderizarHistorico(lista, vazioEl, entradas, { aoReabrir, aoApagar }) {
  esvaziar(lista);
  vazioEl.hidden = entradas.length > 0;
  for (const e of entradas) {
    const data = new Date(e.data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    const previa = e.textoOriginal.length > 90 ? e.textoOriginal.slice(0, 90) + "…" : e.textoOriginal;
    const selos = criar("div", { classe: "linha quebra" },
      criar("span", { classe: "selo-servico", texto: NOMES_ORIGEM[e.origem] || "Texto digitado" }),
      criar("span", { classe: "selo-servico", texto: "Análise (LLM)" }),
      e.usouTts ? criar("span", { classe: "selo-servico", texto: "Leitura em voz (TTS)" }) : null);
    lista.append(criar("li", { classe: "item-historico" },
      criar("div", {},
        criar("time", { datetime: e.data, texto: data }),
        criar("p", { classe: "previa-historico", texto: previa }),
        selos),
      criar("div", { classe: "linha quebra" },
        criar("button", { type: "button", classe: "secundario pequeno", texto: "Reabrir", aoClick: () => aoReabrir(e.id) }),
        criar("button", { type: "button", classe: "secundario pequeno", texto: "Apagar", "aria-label": `Apagar análise de ${data}`, aoClick: () => aoApagar(e.id) }))));
  }
}
