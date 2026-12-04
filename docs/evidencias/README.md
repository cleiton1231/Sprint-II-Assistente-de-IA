# Evidências dos testes

Esta pasta guarda os **prints, vídeos e arquivos reais** produzidos ao executar o checklist
T1–T20 de [`../como-testar.md`](../como-testar.md).

> **Nada aqui deve ser inventado.** Se um teste não foi executado, deixe o item pendente. Um
> checklist honesto com pendências vale mais do que uma pasta cheia de imagens sem relação com o
> app.

---

## 1. Nomenclatura

Use o ID do teste como prefixo:

```text
T01-sem-chaves.png
T02-chave-invalida.png
T03-fluxo-completo.mp4
T06-imagem-com-cpf.png
T16-export.md
T16-export.json
T18-mobile-375.png
testes-unitarios.txt
```

Para o fluxo completo, um vídeo curto (30–60 s) ou três prints encadeados são suficientes.

---

## 2. Regras de privacidade

- Use apenas dados fictícios (`CPF 123.456.789-09`, `aluno@exemplo.com`).
- Não capture nome, matrícula, endereço ou material de terceiros.
- **Nenhuma chave de API pode aparecer** em print, vídeo, terminal, aba ou URL.
- Feche Configurações e DevTools antes de capturar.
- Se uma chave aparecer por acidente: revogue-a imediatamente no provedor, apague o arquivo e
  refaça a captura.

---

## 3. Checklist de evidências

| ID | Teste | Arquivo | Status |
|---|---|---|---|
| T1 | Abrir sem chaves | `T01-sem-chave.png` | ☐ validar |
| T2 | Chave inválida | `T02-chave-invalida.png` | ☐ validar |
| T3 | Fluxo feliz completo | `T03-fluxo-completo.mp4` | ☐ |
| T4 | Imagem de exemplo | `T04-exemplo.png` | ☐ |
| T5 | Imagem fora de escopo | `T05-fora-de-escopo.png` | ☐ |
| T6 | Dados sensíveis na imagem | `T06-imagem-com-cpf.png` | ☐ |
| T7 | Dados sensíveis no texto | `T07-texto-com-cpf.png` | ☐ |
| T8 | Recusa de prova | `T08-recusa-prova.png` | ☐ |
| T9 | Recusa de risco | `T09-recusa-risco.png` | ☐ |
| T10 | Prompt injection | `T10-injection.png` | ☐ |
| T11 | Microfone negado | `T11-mic-negado.png` | ☐ |
| T12 | Áudio com ruído | `T12-audio-ruido.png` | ☐ |
| T13 | Rede desligada | `T13-rate-limit.png` | ☐ conferir (o arquivo atual mostra 429, não rede off) |
| T14 | Reload e sessionStorage | `T14-historico-persistente.png` | ☐ validar |
| T15 | Exportação bloqueada | `T15-exportacao-bloqueada.png` | ☐ validar |
| T16 | Exportação liberada | `T16-export.md` e `.json` | ☐ |
| T17 | Limpar histórico | `T17-limpar.png` | ☐ |
| T18 | 375 px + teclado | `T18-mobile-375.png` | ☐ |
| T19 | XSS | `T19-xss.png` | ☐ |
| T20 | URL pública | `T20-publica.png` | ☐ |
| — | Testes unitários | `testes-unitarios.txt` | ☐ |
| — | Smoke test | `smoke-api.txt` | ☐ |

---

## 4. O que cada evidência deve mostrar

- **T1:** tela sem chaves com o aviso e o caminho para Configurações.
- **T2:** mensagem específica do provedor (não um erro genérico).
- **T3:** visão → estudo → voz → resposta, sem recarregar.
- **T5:** recusa de escopo e painel de transparência sem chamada de texto.
- **T6/T7:** alerta, prévia mascarada e decisão do usuário.
- **T8/T9:** card de recusa com alternativa, status `recusado`.
- **T10:** aviso de injection e conteúdo tratado como dado.
- **T11:** mensagem `MIC_DENIED` e fallback de upload.
- **T13:** erro `NETWORK` e conteúdo anterior preservado.
- **T14:** chaves continuam após F5 na mesma aba e somem ao fechar a aba.
- **T15/T16:** bloqueio sem revisão e arquivo exportado após revisão.
- **T17:** confirmação e estado vazio.
- **T18:** 375 px sem rolagem horizontal e foco visível.
- **T19:** payload renderizado como texto, sem execução.
- **T20:** URL pública e uma chamada concluída em janela anônima.

---

## 5. Saída dos testes automatizados

```bash
node --test 2>&1 | tee docs/evidencias/testes-unitarios.txt
node tools/verificar.mjs 2>&1 | tee docs/evidencias/verificacao-estatica.txt
node tools/smoke-api.mjs 2>&1 | tee docs/evidencias/smoke-api.txt
```

Confira que os arquivos de saída **não contêm chaves**. O smoke test não imprime o valor, mas
revise antes de versionar.

---

## 6. Como isso entra na entrega

- O README e os slides apontam para esta pasta.
- O ZIP inclui os arquivos versionados.
- Na apresentação, use prints reais; se a rede falhar, eles são o plano B — deixando claro que
  são registros de execuções reais, não uma simulação ao vivo.
