// services/vision.js
// SERVIÇO 1: visão computacional / OCR (entrada por imagem).
//
// Como é chamado: a foto vira base64 e vai dentro do pedido como "inline_data"
// (mime_type + data), junto com um prompt pedindo a transcrição fiel.
// O modelo multimodal "lê" a imagem e devolve só o texto.
//
// Tratamento de erros (rótulo "Foto → texto (visão/OCR)"):
//   - formato inválido (só jpg/png/webp) e imagem grande demais (> 4 MB): checados ANTES de enviar;
//   - sem chave, chave inválida, modelo inexistente, cota, 5xx, rede, timeout e bloqueio de
//     segurança: vêm de gemini.js;
//   - imagem sem texto legível: o modelo responde SEM_TEXTO e avisamos o usuário.

import { LIMITES } from "../config.js?v=5";
import { chamarGemini, extrairTexto, ErroServico } from "../gemini.js?v=5";

const TIPOS_ACEITOS = ["image/jpeg", "image/png", "image/webp"];

const PROMPT_OCR =
  "Transcreva fielmente todo o texto presente nesta imagem (impresso ou manuscrito), " +
  "preservando a ordem de leitura, os parágrafos e a pontuação. " +
  "Não corrija, não traduza, não resuma, não comente e não use markdown. " +
  "Se alguma palavra estiver ilegível, escreva [ilegível]. " +
  "Se não houver texto legível, responda exatamente: SEM_TEXTO";

// Valida o arquivo antes de gastar cota da API.
export function validarImagem(arquivo) {
  if (!arquivo) {
    throw new ErroServico("visao", "arquivo", "escolha uma imagem primeiro.");
  }
  if (!TIPOS_ACEITOS.includes(arquivo.type)) {
    throw new ErroServico("visao", "formato", "formato não aceito. Use JPG, PNG ou WebP.");
  }
  if (arquivo.size > LIMITES.maxImagemBytes) {
    const mb = (arquivo.size / 1024 / 1024).toFixed(1);
    throw new ErroServico("visao", "tamanho",
      `a imagem tem ${mb} MB; o máximo é ${LIMITES.maxImagemBytes / 1024 / 1024} MB.`);
  }
}

// Lê o arquivo e devolve só a parte base64 (sem o prefixo "data:image/...;base64,").
function arquivoParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(",")[1]);
    leitor.onerror = () => reject(new ErroServico("visao", "arquivo", "não foi possível ler o arquivo."));
    leitor.readAsDataURL(arquivo);
  });
}

// Função principal do serviço. Devolve { texto, semTexto }.
export async function transcreverImagem(arquivo, { chave, modelo }) {
  validarImagem(arquivo);
  const base64 = await arquivoParaBase64(arquivo);

  const corpo = {
    contents: [{
      role: "user",
      parts: [
        { inline_data: { mime_type: arquivo.type, data: base64 } }, // a imagem
        { text: PROMPT_OCR },                                       // a instrução
      ],
    }],
  };

  const dados = await chamarGemini({ servico: "visao", modelo, corpo, chave });
  const texto = extrairTexto(dados);

  // O prompt combina a palavra-código SEM_TEXTO para "nada legível".
  if (!texto || (texto.length < 30 && texto.includes("SEM_TEXTO"))) {
    return { texto: "", semTexto: true };
  }
  return { texto, semTexto: false };
}
