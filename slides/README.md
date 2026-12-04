# Slides — EcoMail Triagem

Deck de 9 slides em 16:9, autocontido (CSS embutido, SVG inline, sem CDN e sem fontes externas).
O arquivo-fonte é [`index.html`](index.html); o PDF final vai em `../docs/slides.pdf`.

---

## 1. Como abrir

**Opção A — servidor local (recomendado):**

```bash
# na raiz do repositório
python3 -m http.server 8080
# abra http://localhost:8080/slides/
```

**Opção B — abrir o arquivo direto:**

Clique duas vezes em `slides/index.html` ou arraste para o navegador. Como o deck não usa módulos
nem `fetch`, funciona via `file://`; as imagens são carregadas por caminho relativo.

**Navegação:** setas `←` `→`, `PageUp`/`PageDown`, espaço, `Home`/`End`. O contador no canto
mostra a posição. Para imprimir, todos os slides aparecem.

---

## 2. Antes de apresentar: substituir os placeholders

O deck usa quatro placeholders:

| Placeholder | Onde aparece | O que colocar |
|---|---|---|
| `{{NOME_1}}` | capa, rodapés e slide 9 | Nome do primeiro integrante |
| `{{NOME_2}}` | capa, rodapés e slide 9 | Nome do segundo integrante |
| `{{REPO_URL}}` | slide 9 | URL do repositório público |
| `{{APP_URL}}` | slide 9 | URL da aplicação publicada e testada |

Busque por `{{` no arquivo e confirme que não sobrou nenhum. O requisito da disciplina é que o
**último slide** tenha as duas URLs.

---

## 3. Prints reais (obrigatório)

O slide 5 tem quatro molduras. Enquanto os arquivos não existem, aparece um aviso com o caminho.
**Não use mockups** e não apresente capturas de teste como se fossem respostas reais de IA.

### 3.1 Arquivos esperados

Salve em `assets/screenshots/reais/` com estes nomes exatos. A subpasta `reais/` existe para
separar as capturas finais das capturas automáticas do `tools/e2e.mjs`, que usa APIs simuladas
e grava em `assets/screenshots/`.

| Arquivo | Tela | Dica de captura |
|---|---|---|
| `01-email.png` | Entrada do e-mail (print ou texto) com consentimento | Enquadre o print, os campos de assunto/remetente/corpo e o botão de leitura |
| `02-triagem.png` | Triagem com intenção, urgência, risco e rascunho | Deixe a evidência de um risco e um `[completar]` legíveis |
| `03-voz.png` | Instrução gravada, transcrição editável e rascunho ajustado | Mostre o player e a citação usada no ajuste |
| `04-historico.png` | Histórico com status + painel de transparência | Mostre um item de sucesso e, se possível, um de erro |

### 3.2 Como capturar

1. Abra o app com chaves de teste válidas e execute o fluxo de verdade.
2. Use uma janela de **1440×900** ou **1600×1000** (proporção 16:10, a mesma das molduras) e
   **recorte a região relevante**. Captura de página inteira fica ilegível quando reduzida para
   a moldura do slide.
3. Espere o carregamento terminar e o foco sair dos campos.
4. Use a captura do sistema ou as DevTools (⋮ → *Capture screenshot*).
5. **Oculte qualquer chave**: feche Configurações, não capture o DevTools/aba de rede e confira o
   canto da tela.
6. Use apenas dados fictícios: nada de e-mail real, nome de cliente, CPF ou senha.
7. Recorte se necessário, mas mantenha a interface reconhecível. Não desenhe uma tela que não existe.
8. Salve em PNG (ou JPEG de alta qualidade) e confira o caminho e as maiúsculas/minúsculas.

Se a captura for de um estado de erro, tudo bem — desde que seja um erro real e rotulado.

### 3.3 Sobre `tools/e2e.mjs`

O script de E2E usa **APIs simuladas** para testar estados da interface e gera capturas em
`assets/screenshots/` (`00-inicio.png`, `01-email.png`, `02-triagem.png`, etc.). Essas imagens **não** entram
automaticamente no deck, porque as molduras apontam para `assets/screenshots/reais/`. Elas:

- servem para testar layout e estados;
- **não** são prova de que a IA respondeu;
- **não** devem ser usadas nos slides como resultado real, a menos que o slide diga claramente
  “teste com API simulada”.

Para o deck final, refaça as capturas com chaves reais e respostas reais.

---

## 4. Gerar o PDF

### 4.1 Script do projeto (recomendado)

Requer Chromium via Playwright instalado no ambiente:

```bash
# na raiz do repositório
node tools/gerar-pdf.mjs
```

O script sobe um servidor local, abre `slides/index.html`, emula `print` e grava
`docs/slides.pdf` em 13,333 × 7,5 in (16:9), com fundo e margem zero.

### 4.2 Chromium/Chrome direto

```bash
chromium --headless --no-pdf-header-footer \
  --print-to-pdf=docs/slides.pdf --virtual-time-budget=5000 slides/index.html
```

Se o binário for `google-chrome` ou `chromium-browser`, ajuste o comando. Em alguns sistemas é
preciso `--no-sandbox` (apenas em ambiente controlado).

### 4.3 Pela interface do navegador

1. Abra o deck e pressione `Ctrl+P` (`Cmd+P` no macOS).
2. Destino: **Salvar como PDF**.
3. Página: **Paisagem**; tamanho do papel: **Personalizado 13,33 × 7,5 in** (ou "A4 paisagem"
   apenas como último recurso).
4. Margens: **Nenhuma**.
5. Marque **Gráficos de plano de fundo**.
6. Desmarque cabeçalho e rodapé.
7. Confirme **9 páginas** e confira se nenhum slide quebrou em duas.

### 4.4 Conferir o PDF

```bash
pdfinfo docs/slides.pdf | grep -E "Pages|Page size"
# esperado: Pages: 9 e Page size próximo de 960 x 540 pts (13,333 x 7,5 in)
```

Se não tiver `pdfinfo`, abra o PDF e confira visualmente: 9 páginas, 16:9, sem tarja branca
grande e sem corte de texto.

---

## 5. Checklist antes de entregar

- [ ] `{{NOME_1}}`, `{{NOME_2}}`, `{{REPO_URL}}` e `{{APP_URL}}` substituídos.
- [ ] Slide 9 com as duas URLs clicáveis e testadas.
- [ ] Quatro prints reais em `assets/screenshots/reais/` e visíveis nos slides.
- [ ] Nenhuma chave, token, e-mail real ou dado de terceiro em print ou slide.
- [ ] Nenhuma captura de API simulada apresentada como resultado real.
- [ ] `docs/slides.pdf` com 9 páginas em 16:9.
- [ ] PDF aberto em outro computador/celular para conferir fontes e cores.
- [ ] Ensaio cronometrado em até 5 minutos (ver `docs/roteiro-apresentacao.md`).
- [ ] O PDF está versionado (não está no `.gitignore`).

---

## 6. Estrutura dos slides

| # | Slide | Conteúdo |
|---|---|---|
| 1 | Capa | Produto, integrantes, disciplina, tags dos serviços |
| 2 | Problema e valor | Dor, proposta e diferenciais de e-mail |
| 3 | IS Canvas | Evolução Sprint I → II → III e blocos principais |
| 4 | Arquitetura | Diagrama com ética local + 3 serviços, sem envio |
| 5 | Telas | 4 prints reais do fluxo |
| 6 | Ética | Riscos de e-mail, C1–C12, recusas |
| 7 | Demo | Roteiro de 90 s e plano B |
| 8 | Limitações | Limitações, aprendizados, próximos passos |
| 9 | Links | Repositório e aplicação + obrigado |

---

## 7. Personalização segura

- **Cores:** edite as variáveis no `:root` do `<style>`. Mantenha contraste alto.
- **Textos:** cabem no espaço atual; se aumentar muito, teste a impressão para não cortar.
- **Novo slide:** copie uma `<section class="slide">`, ajuste o contador manual (`01`/`09`) e
  atualize o total. O JS conta os slides automaticamente, mas os rótulos são estáticos.
- **Imagens:** mantenha a proporção 16:10 nas molduras; use `object-fit: cover`.
- **Não adicione CDN, fontes externas ou scripts de terceiros.** O deck deve funcionar offline.

---

## 8. Problemas comuns

| Sintoma | Causa | Solução |
|---|---|---|
| Slide em branco no PDF | `@media print` ou `display:none` sobrescrito | Confira se o slide tem a classe `slide` e se o CSS de impressão está intacto |
| 10 páginas em vez de 9 | `page-break` extra ou slide duplicado | Conte as `<section class="slide">`; remova o slide extra |
| Print cortado | Papel diferente de 13,333 × 7,5 in | Use o tamanho personalizado ou o script `gerar-pdf.mjs` |
| Fundo sem cor | "Gráficos de plano de fundo" desmarcado | Marque a opção ou use o script |
| Imagem não aparece | Caminho/nome errado ou pasta ausente | Confira `assets/screenshots/reais/` e as extensões |
| Fonte diferente | Sistema sem a fonte serifada | O deck usa pilha do sistema; a aparência pode variar levemente, sem quebrar |
| Placeholder na entrega | Não substituiu | Busque por `{{` no HTML e no README |

---

*O deck não contém chaves e não faz chamadas de rede. Ele é apenas uma apresentação estática.*
