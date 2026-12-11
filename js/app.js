// app.js
// Versão dos arquivos: os imports usam "?v=5" para o navegador não reaproveitar
// arquivos antigos do cache. Ao publicar uma mudança, troque o número em todos.
// Orquestra o fluxo principal. Cada serviço de IA é chamado dentro do seu próprio
// try/catch e mostra o erro na sua própria área da tela:
//   - Foto (OCR)  -> #erro-ocr
//   - Ditado      -> #erro-voz
//   - Análise LLM -> #erro-analise
//   - Leitura TTS -> #erro-tts
// Assim, se um serviço falhar, os outros continuam funcionando.

import { LIMITES, lerChaveSalva, salvarChave, apagarChaveSalva, lerModelos, salvarModelos, restaurarModelos } from "./config.js?v=5";
import { testarChave } from "./gemini.js?v=5";
import { analisarTexto } from "./services/llm.js?v=5";
import { transcreverImagem, validarImagem } from "./services/vision.js?v=5";
import {
  iniciarGravacao, transcreverAudio, falarTexto, falarComNavegador, pararVozDoNavegador, navegadorSuportaVoz,
} from "./services/audio.js?v=5";
import { detectarDadosSensiveis, mascararDados, resumirAchados, verificarEscopo } from "./ethics.js?v=5";
import {
  listarHistorico, adicionarAoHistorico, atualizarEntrada, buscarEntrada, removerEntrada, limparHistorico,
} from "./history.js?v=5";
import {
  mostrarStatus, mostrarErro, mostrarMensagemErro, limparErro, iniciarAbas, iniciarModal, abrirModalNaPrimeiraVisita, mostrarAlertaDados,
  renderizarResultado, renderizarHistorico, criar,
} from "./ui.js?v=5";

const $ = (id) => document.getElementById(id);

// Estado da tela (só o que precisa lembrar entre ações)
const estado = {
  origem: "texto",        // de onde veio o texto do editor: "texto" | "ocr" | "voz"
  imagem: null,           // arquivo de imagem escolhido
  audio: null,            // Blob de áudio gravado ou enviado
  gravacao: null,         // gravação em andamento
  urlPrevia: { imagem: null, audio: null, tts: null }, // URLs temporárias a liberar
  idAtual: null,          // id da entrada do histórico aberta
  textoEnviado: "",       // texto exato usado na análise atual (para o diff)
};

// ======================= Leitura de configurações =======================

function obterChave() {
  return $("chave").value.trim();
}

function obterModelos() {
  return {
    texto: $("modelo-texto").value.trim(),
    visao: $("modelo-visao").value.trim(),
    stt: $("modelo-stt").value.trim(),
    tts: $("modelo-tts").value.trim(),
  };
}

// Grava a chave conforme as caixas: "neste navegador" (localStorage) tem prioridade
// sobre "nesta aba" (sessionStorage). Sem nenhuma marcada, nada é gravado.
function sincronizarChave() {
  const chave = obterChave();
  if (chave && $("lembrar-navegador").checked) salvarChave(chave, "navegador");
  else if (chave && $("lembrar").checked) salvarChave(chave, "aba");
  else apagarChaveSalva();
}

// Botão "Esquecer chave": limpa o campo e os dois armazenamentos.
function aoEsquecerChave() {
  apagarChaveSalva();
  $("chave").value = "";
  $("lembrar").checked = false;
  $("lembrar-navegador").checked = false;
  $("status-chave").textContent = "Chave apagada deste navegador.";
}

// ======================= 1. Configuração =======================

function iniciarConfiguracao() {
  const salva = lerChaveSalva();
  if (salva.chave) {
    $("chave").value = salva.chave;
    $(salva.onde === "navegador" ? "lembrar-navegador" : "lembrar").checked = true;
  }
  preencherModelos(lerModelos());

  $("chave").addEventListener("input", sincronizarChave);
  $("lembrar").addEventListener("change", sincronizarChave);
  $("lembrar-navegador").addEventListener("change", sincronizarChave);
  $("btn-esquecer-chave").addEventListener("click", aoEsquecerChave);

  for (const id of ["modelo-texto", "modelo-visao", "modelo-stt", "modelo-tts"]) {
    $(id).addEventListener("change", () => salvarModelos(obterModelos()));
  }
  $("btn-restaurar-modelos").addEventListener("click", () => preencherModelos(restaurarModelos()));
  $("btn-testar-chave").addEventListener("click", aoTestarChave);
}

function preencherModelos(modelos) {
  $("modelo-texto").value = modelos.texto;
  $("modelo-visao").value = modelos.visao;
  $("modelo-stt").value = modelos.stt;
  $("modelo-tts").value = modelos.tts;
}

async function aoTestarChave() {
  const status = $("status-chave");
  status.className = "status";
  mostrarStatus(status, "Testando a chave…");
  try {
    await testarChave(obterChave());
    status.className = "status ok";
    mostrarStatus(status, "Chave válida. Você já pode usar os serviços de IA.");
  } catch (e) {
    status.className = "status erro-texto";
    mostrarStatus(status, e.message || "Não foi possível testar a chave.");
  }
}

// ======================= 2. Entrada =======================

function iniciarEntrada() {
  iniciarAbas(document.querySelector(".abas"));

  $("texto").addEventListener("input", atualizarContador);
  $("btn-limpar").addEventListener("click", limparEditor);

  // Foto e áudio vão ao Google ANTES da checagem local: só liberamos o envio após o "Entendi"
  $("ciente-foto").addEventListener("change", atualizarBotoesEnvio);
  $("ciente-voz").addEventListener("change", atualizarBotoesEnvio);
  atualizarBotoesEnvio();

  $("arquivo-imagem").addEventListener("change", aoEscolherImagem);
  $("btn-ocr").addEventListener("click", aoTranscreverImagem);

  $("btn-gravar").addEventListener("click", aoAlternarGravacao);
  $("arquivo-audio").addEventListener("change", aoEscolherAudio);
  $("btn-transcrever").addEventListener("click", aoTranscreverAudio);

  $("btn-analisar").addEventListener("click", aoAnalisar);
  atualizarContador();
}

// Habilita os botões que enviam foto/áudio ao Google só se o aviso foi marcado como lido.
// (Se uma gravação está em andamento, o botão continua ativo para poder parar.)
function atualizarBotoesEnvio() {
  const fotoOk = $("ciente-foto").checked;
  const vozOk = $("ciente-voz").checked;
  $("btn-ocr").disabled = !fotoOk;
  $("btn-gravar").disabled = !vozOk && !estado.gravacao;
  $("btn-transcrever").disabled = !vozOk;
}

function atualizarContador() {
  const tamanho = $("texto").value.length;
  const contador = $("contador");
  contador.textContent = `${tamanho} / ${LIMITES.maxCaracteres}`;
  contador.classList.toggle("estourou", tamanho > LIMITES.maxCaracteres);
}

function limparEditor() {
  $("texto").value = "";
  $("aviso-transcricao").hidden = true;
  estado.origem = "texto";
  atualizarContador();
  $("texto").focus();
}

// Coloca o texto transcrito no editor, avisa que precisa conferir e roda a checagem de
// dados sensíveis no texto transcrito (a foto/o áudio já foi enviado, mas o texto ainda não
// foi para análise).
function colocarNoEditor(texto, origem, aviso) {
  $("texto").value = texto;
  estado.origem = origem;
  atualizarContador();
  const caixa = $("aviso-transcricao");
  caixa.textContent = aviso;
  caixa.hidden = false;
  const achados = acharDadosSensiveis().todos;
  if (achados.length > 0) mostrarAlertaEtica(achados);
  else esconderEtica();
  $("texto").focus();
}

// Libera uma URL temporária anterior (evita vazamento de memória) e cria a nova.
function trocarUrl(chave, blob) {
  if (estado.urlPrevia[chave]) URL.revokeObjectURL(estado.urlPrevia[chave]);
  estado.urlPrevia[chave] = blob ? URL.createObjectURL(blob) : null;
  return estado.urlPrevia[chave];
}

// ----- Serviço 1: foto -> texto (OCR) -----

function aoEscolherImagem() {
  const arquivo = $("arquivo-imagem").files[0];
  limparErro($("erro-ocr"));
  mostrarStatus($("status-ocr"), "");
  estado.imagem = null;
  $("previa-imagem").hidden = true;
  if (!arquivo) return;
  try {
    validarImagem(arquivo); // já avisa formato/tamanho antes de enviar
    estado.imagem = arquivo;
    $("previa-imagem").src = trocarUrl("imagem", arquivo);
    $("previa-imagem").hidden = false;
  } catch (e) {
    mostrarErro($("erro-ocr"), e);
  }
}

async function aoTranscreverImagem() {
  const erro = $("erro-ocr");
  limparErro(erro);
  $("btn-ocr").disabled = true;
  mostrarStatus($("status-ocr"), "Lendo a imagem com IA…");
  try {
    const r = await transcreverImagem(estado.imagem, { chave: obterChave(), modelo: obterModelos().visao });
    if (r.semTexto) {
      mostrarStatus($("status-ocr"), "");
      mostrarMensagemErro(erro, "Foto → texto (visão/OCR): não encontrei texto legível nesta imagem. Tente uma foto mais nítida.");
      return;
    }
    colocarNoEditor(r.texto, "ocr", "Texto transcrito por IA a partir da foto. Confira a transcrição antes de analisar, principalmente se for manuscrito.");
    mostrarStatus($("status-ocr"), "Transcrição pronta. Ela foi colocada no editor abaixo.");
  } catch (e) {
    mostrarStatus($("status-ocr"), "");
    mostrarErro(erro, e);
  } finally {
    atualizarBotoesEnvio();
  }
}

// ----- Serviço 2a: voz -> texto (ditado) -----

function mostrarTempo(segundos) {
  const s = Math.floor(segundos);
  $("tempo-gravacao").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function definirAudio(blob) {
  estado.audio = blob;
  const previa = $("previa-audio");
  previa.src = trocarUrl("audio", blob);
  previa.hidden = false;
}

async function aoAlternarGravacao() {
  const erro = $("erro-voz");
  const botao = $("btn-gravar");
  if (estado.gravacao) { // já gravando: parar
    estado.gravacao.parar();
    return;
  }
  limparErro(erro);
  try {
    estado.gravacao = await iniciarGravacao(mostrarTempo);
    botao.textContent = "Parar gravação";
    atualizarBotoesEnvio();
    mostrarStatus($("status-voz"), "Gravando… fale perto do microfone.");
    estado.gravacao.finalizado.then((blob) => { // roda ao parar (botão ou limite de 60 s)
      estado.gravacao = null;
      botao.textContent = "Gravar";
      atualizarBotoesEnvio();
      definirAudio(blob);
      mostrarStatus($("status-voz"), "Gravação pronta. Clique em “Transcrever áudio”.");
    });
  } catch (e) {
    mostrarStatus($("status-voz"), "");
    mostrarErro(erro, e);
  }
}

function aoEscolherAudio() {
  const arquivo = $("arquivo-audio").files[0];
  limparErro($("erro-voz"));
  if (arquivo) {
    definirAudio(arquivo);
    mostrarStatus($("status-voz"), "Áudio carregado. Clique em “Transcrever áudio”.");
  }
}

async function aoTranscreverAudio() {
  const erro = $("erro-voz");
  limparErro(erro);
  $("btn-transcrever").disabled = true;
  mostrarStatus($("status-voz"), "Transcrevendo o áudio com IA…");
  try {
    const r = await transcreverAudio(estado.audio, { chave: obterChave(), modelo: obterModelos().stt });
    if (r.semFala) {
      mostrarStatus($("status-voz"), "");
      mostrarMensagemErro(erro, "Ditado (voz → texto): não encontrei fala compreensível no áudio.");
      return;
    }
    colocarNoEditor(r.texto, "voz", "Texto transcrito por IA a partir da sua voz. Confira a transcrição: sotaques, ruído e termos técnicos podem gerar erros.");
    mostrarStatus($("status-voz"), "Transcrição pronta. Ela foi colocada no editor abaixo.");
  } catch (e) {
    mostrarStatus($("status-voz"), "");
    mostrarErro(erro, e);
  } finally {
    atualizarBotoesEnvio();
  }
}

// ======================= 3. Verificação ética + análise =======================

async function aoAnalisar() {
  const erro = $("erro-analise");
  limparErro(erro);
  esconderEtica();
  const texto = $("texto").value.trim();
  const objetivo = $("objetivo").value;

  if (!texto) {
    mostrarMensagemErro(erro, "Análise de texto (LLM): digite, cole ou transcreva um texto primeiro.");
    return;
  }
  if (texto.length > LIMITES.maxCaracteres) {
    mostrarMensagemErro(erro, `Análise de texto (LLM): o texto tem ${texto.length} caracteres; o máximo é ${LIMITES.maxCaracteres}.`);
    return;
  }

  // Pré-recusa local (antes de gastar uma chamada de API)
  const escopo = verificarEscopo(texto, objetivo);
  if (escopo.bloqueado) {
    mostrarMensagemErro(erro, `Pedido recusado pelo TextAI (${escopo.motivo}). O TextAI só revisa textos existentes e não apoia esse tipo de uso.`);
    return;
  }

  // Dados sensíveis: avisa antes de enviar (vale para o texto E para o objetivo/contexto)
  const achados = acharDadosSensiveis().todos;
  if (achados.length > 0) {
    mostrarAlertaEtica(achados);
    $("alerta-dados").focus();
    return; // espera o usuário escolher um dos 3 botões
  }
  await executarAnalise(texto);
}

// Procura dados sensíveis nos dois campos que vão para a API. Guardamos separado
// (texto e objetivo) porque a máscara usa as posições de cada campo.
function acharDadosSensiveis() {
  const texto = detectarDadosSensiveis($("texto").value);
  const objetivo = detectarDadosSensiveis($("objetivo").value);
  return { texto, objetivo, todos: [...texto, ...objetivo] };
}

function mostrarAlertaEtica(achados) {
  $("passo-etica").hidden = false;
  mostrarAlertaDados($("lista-dados"), resumirAchados(achados));
}

function esconderEtica() {
  $("passo-etica").hidden = true;
}

function iniciarEtica() {
  $("btn-mascarar").addEventListener("click", async () => {
    const achados = acharDadosSensiveis();
    $("texto").value = mascararDados($("texto").value, achados.texto);
    $("objetivo").value = mascararDados($("objetivo").value, achados.objetivo); // a máscara vale para os dois
    atualizarContador();
    esconderEtica();
    await executarAnalise($("texto").value.trim());
  });
  $("btn-enviar-assim").addEventListener("click", async () => {
    esconderEtica();
    await executarAnalise($("texto").value.trim());
  });
  $("btn-voltar").addEventListener("click", () => {
    esconderEtica();
    $("texto").focus();
  });
}

// ======================= Serviço 3: análise com LLM =======================

async function executarAnalise(texto) {
  const erro = $("erro-analise");
  const botao = $("btn-analisar");
  limparErro(erro);
  botao.disabled = true;
  mostrarStatus($("status-analise"), "Analisando o texto com IA… isso pode levar alguns segundos.");
  try {
    const analise = await analisarTexto(texto, $("objetivo").value, { chave: obterChave(), modelo: obterModelos().texto });
    mostrarStatus($("status-analise"), "");
    estado.textoEnviado = texto;
    const entrada = adicionarAoHistorico({ origem: estado.origem, textoOriginal: texto, analise });
    estado.idAtual = entrada.id;
    mostrarResultado(entrada);
    atualizarHistorico();
  } catch (e) {
    mostrarStatus($("status-analise"), "");
    mostrarErro(erro, e);
  } finally {
    botao.disabled = false;
  }
}

// ======================= 4. Resultado =======================

function mostrarResultado(entrada) {
  const { analise, textoOriginal } = entrada;
  estado.idAtual = entrada.id;
  estado.textoEnviado = textoOriginal;

  $("passo-resultado").hidden = false;
  renderizarResultado($("resultado-conteudo"), analise, textoOriginal, aoDecidirSugestao, entrada.decisoes || {});

  // Bloco de texto final, ouvir, revisão humana: só quando houve revisão (dentro do escopo)
  const houveRevisao = analise.emEscopo;
  $("bloco-final").hidden = !houveRevisao;
  $("passo-revisao").hidden = !houveRevisao;
  // O texto final começa igual ao ORIGINAL; cada "Aceitar" troca um trecho pela sugestão
  $("texto-final").value = entrada.textoFinal ?? textoOriginal;
  mostrarStatus($("status-final"), "");
  $("confirmou-revisao").checked = false;
  atualizarBotoesSaida();
  limparErro($("erro-tts"));
  mostrarStatus($("status-tts"), "");
  mostrarStatus($("status-saida"), "");
  $("audio-tts").hidden = true;
  $("audio-tts").removeAttribute("src");
  pararVozDoNavegador();

  $("passo-resultado").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Troca só a PRIMEIRA ocorrência de "de" por "para" (função evita que "$&" no texto vire padrão).
function trocarPrimeira(texto, de, para) {
  return texto.replace(de, () => para);
}

// Aplica uma ação do usuário sobre a sugestão de número "indice".
//   acao: "aceitar" (trecho -> sugestão no texto final), "ignorar" ou "desfazer"
//         (desfazer reverte uma sugestão aceita ou reconsidera uma ignorada).
// Devolve { decisao: "pendente" | "aceita" | "ignorada", mensagem } para a tela redesenhar os botões.
function aoDecidirSugestao(indice, acao) {
  const entrada = buscarEntrada(estado.idAtual);
  if (!entrada) return { decisao: "pendente", mensagem: "" };
  const problema = entrada.analise.problemas[indice];
  const decisoes = { ...(entrada.decisoes || {}) };
  const atual = decisoes[indice] || "pendente";
  const campo = $("texto-final");

  if (acao === "ignorar") {
    decisoes[indice] = "ignorada";
    atualizarEntrada(entrada.id, { decisoes });
    return { decisao: "ignorada", mensagem: "Sugestão ignorada." };
  }

  if (acao === "aceitar") {
    if (!campo.value.includes(problema.trecho)) {
      return { decisao: atual, mensagem: "Não achei o trecho no texto final: ele foi editado manualmente. Aplique a sugestão à mão." };
    }
    campo.value = trocarPrimeira(campo.value, problema.trecho, problema.sugestao);
    decisoes[indice] = "aceita";
    atualizarEntrada(entrada.id, { decisoes, textoFinal: campo.value });
    return { decisao: "aceita", mensagem: "Aplicada ao texto final." };
  }

  // acao === "desfazer"
  if (atual === "aceita") {
    if (!campo.value.includes(problema.sugestao)) {
      return { decisao: "aceita", mensagem: "Não achei a sugestão no texto final: ela foi editada manualmente. Desfaça à mão." };
    }
    campo.value = trocarPrimeira(campo.value, problema.sugestao, problema.trecho);
  }
  delete decisoes[indice];
  atualizarEntrada(entrada.id, { decisoes, textoFinal: campo.value });
  return { decisao: "pendente", mensagem: atual === "aceita" ? "Desfeita no texto final." : "" };
}

// Troca o texto final inteiro (versão revisada ou original) e zera as decisões individuais,
// porque elas deixam de refletir o que está no campo.
function definirTextoFinal(entrada, texto, aviso) {
  $("texto-final").value = texto;
  atualizarEntrada(entrada.id, { textoFinal: texto, decisoes: {} });
  renderizarResultado($("resultado-conteudo"), entrada.analise, entrada.textoOriginal, aoDecidirSugestao, {});
  mostrarStatus($("status-final"), aviso);
}

// Confirma antes de sobrescrever se o texto final já tem edições/sugestões aceitas.
function confirmarSubstituicao(entrada, mensagem) {
  const mexido = $("texto-final").value !== entrada.textoOriginal;
  return !mexido || window.confirm(mensagem);
}

function aoUsarVersaoRevisada() {
  const entrada = buscarEntrada(estado.idAtual);
  if (!entrada) return;
  const aviso = "Isso SUBSTITUI o texto final atual (inclusive suas edições e as sugestões já aceitas) pela versão revisada completa. Continuar?";
  if (!confirmarSubstituicao(entrada, aviso)) return;
  definirTextoFinal(entrada, entrada.analise.versaoRevisada, "Texto final substituído pela versão revisada completa.");
}

function aoVoltarAoOriginal() {
  const entrada = buscarEntrada(estado.idAtual);
  if (!entrada) return;
  const aviso = "Isso descarta suas edições e as sugestões aceitas e volta ao texto original. Continuar?";
  if (!confirmarSubstituicao(entrada, aviso)) return;
  definirTextoFinal(entrada, entrada.textoOriginal, "Texto final voltou ao original.");
}

function salvarTextoFinal() {
  if (estado.idAtual) atualizarEntrada(estado.idAtual, { textoFinal: $("texto-final").value });
}

// ----- Serviço 2b: texto -> voz (leitura em voz alta) -----

async function aoOuvir() {
  const erro = $("erro-tts");
  limparErro(erro);
  $("btn-ouvir").disabled = true;
  mostrarStatus($("status-tts"), "Gerando a voz com IA…");
  try {
    const wav = await falarTexto($("texto-final").value, { chave: obterChave(), modelo: obterModelos().tts });
    const player = $("audio-tts");
    player.src = trocarUrl("tts", wav);
    player.hidden = false;
    mostrarStatus($("status-tts"), "Voz gerada por IA. Use os controles abaixo para ouvir.");
    player.play().catch(() => {}); // o navegador pode exigir clique no play; sem problema
    if (estado.idAtual) {
      atualizarEntrada(estado.idAtual, { usouTts: true });
      atualizarHistorico();
    }
  } catch (e) {
    mostrarStatus($("status-tts"), "");
    mostrarErro(erro, e);
  } finally {
    $("btn-ouvir").disabled = false;
  }
}

function aoOuvirNavegador() {
  const erro = $("erro-tts");
  limparErro(erro);
  try {
    falarComNavegador($("texto-final").value);
    mostrarStatus($("status-tts"), "Lendo com a voz do navegador (não é IA da API).");
  } catch (e) {
    mostrarErro(erro, e);
  }
}

function iniciarResultado() {
  $("texto-final").addEventListener("input", salvarTextoFinal);
  $("btn-versao-revisada").addEventListener("click", aoUsarVersaoRevisada);
  $("btn-voltar-original").addEventListener("click", aoVoltarAoOriginal);
  $("btn-ouvir").addEventListener("click", aoOuvir);
  $("btn-ouvir-navegador").addEventListener("click", aoOuvirNavegador);
  $("btn-parar-voz").addEventListener("click", () => {
    pararVozDoNavegador();
    $("audio-tts").pause();
    mostrarStatus($("status-tts"), "");
  });
  if (!navegadorSuportaVoz()) $("btn-ouvir-navegador").hidden = true;

  $("confirmou-revisao").addEventListener("change", atualizarBotoesSaida);
  $("btn-copiar").addEventListener("click", aoCopiar);
  $("btn-baixar").addEventListener("click", aoBaixar);
}

// ======================= 5. Revisão humana: copiar e baixar =======================

function atualizarBotoesSaida() {
  const liberado = $("confirmou-revisao").checked;
  $("btn-copiar").disabled = !liberado;
  $("btn-baixar").disabled = !liberado;
}

async function aoCopiar() {
  try {
    await navigator.clipboard.writeText($("texto-final").value);
    mostrarStatus($("status-saida"), "Texto copiado.");
  } catch (e) {
    mostrarStatus($("status-saida"), "Não foi possível copiar automaticamente. Selecione o texto final e use Ctrl+C.");
  }
}

function aoBaixar() {
  const blob = new Blob([$("texto-final").value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = criar("a", { href: url, download: "textai-revisado.txt" });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  mostrarStatus($("status-saida"), "Arquivo textai-revisado.txt baixado.");
}

// ======================= 6. Histórico =======================

function atualizarHistorico() {
  renderizarHistorico($("lista-historico"), $("historico-vazio"), listarHistorico(), {
    aoReabrir(id) {
      const entrada = buscarEntrada(id);
      if (!entrada) return;
      $("texto").value = entrada.textoOriginal;
      estado.origem = entrada.origem;
      atualizarContador();
      mostrarResultado(entrada);
    },
    aoApagar(id) {
      removerEntrada(id);
      atualizarHistorico();
    },
  });
}

function iniciarHistorico() {
  $("btn-limpar-historico").addEventListener("click", () => {
    limparHistorico();
    atualizarHistorico();
  });
  atualizarHistorico();
}

// ======================= Início =======================

iniciarModal($("modal-como"), $("btn-como-funciona"), $("btn-fechar-modal"));
abrirModalNaPrimeiraVisita($("modal-como")); // abre sozinho só na primeira visita da sessão
iniciarConfiguracao();
iniciarEntrada();
iniciarEtica();
iniciarResultado();
iniciarHistorico();
