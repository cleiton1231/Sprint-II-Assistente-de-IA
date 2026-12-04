# EstudoAtivo

> **Da foto do material ao estudo ativo verificável — com a fonte à vista e limites explícitos.**

**Integrantes:** {{NOME_1}} e {{NOME_2}}<br>
**Disciplina:** TI2 — Sprint 3 (MVP de sistema inteligente com 3 serviços de IA)<br>
**Aplicação publicada:** {{APP_URL}}<br>
**Repositório:** {{REPO_URL}}

> [!IMPORTANT]
> **Este README contém placeholders.** Antes de entregar, substitua `{{NOME_1}}`, `{{NOME_2}}`,
> `{{REPO_URL}}` e `{{APP_URL}}`, gere o PDF dos slides e execute o checklist de testes.
> O repositório **não afirma** que os testes já passaram nem que o app já está publicado:
> essas verificações precisam ser feitas e registradas por vocês em `docs/evidencias/`.

---

## 1. O que é o EstudoAtivo

Estudantes fotografam apostilas, quadros e anotações, mas raramente transformam esse material em
**estudo ativo** — resumo, perguntas, flashcards, revisão. Ferramentas de IA prontas entregam
respostas sem mostrar de onde tiraram a informação, não sinalizam erros e não dão controle sobre
os dados enviados. O resultado é dependência, conteúdo alucinado estudado como verdade e risco de
vazar dados pessoais que estavam na foto.

O **EstudoAtivo** é uma aplicação web estática que recebe a foto de um material de estudo e
devolve um pacote de estudo **fundamentado no texto extraído**: resumo, tópicos explicados,
flashcards, quiz, glossário e lacunas declaradas. Cada item relevante cita um trecho literal do
material; quando a resposta não está lá, o app escreve "não consta no material" em vez de
inventar. O aluno pode perguntar por voz e receber uma resposta curta com citação.

O princípio do produto é **humano no loop**: tudo é rotulado como rascunho gerado por IA, o aluno
edita, confere as fontes e só então exporta. A privacidade é por padrão: não existe backend, as
chaves de API ficam apenas na sessão do navegador, o histórico é local e apagável e os dados
sensíveis são detectados e mascarados antes de seguir para o modelo de texto. O escopo é
declarado: o app não resolve provas, não escreve trabalho autoral e não dá orientação médica,
jurídica ou financeira.

---

## 2. Fluxo em 30 segundos

1. **Configurar chaves** de teste do Groq e do Google Gemini na própria interface.
2. **Enviar uma foto** do material (upload, câmera, arrastar/soltar, colar) ou usar a imagem de exemplo.
3. **S1 — Visão (Gemini):** extrai texto, tópicos, qualidade e avisos; sinaliza trechos ilegíveis e dados sensíveis.
4. **S2 — Texto (Groq):** gera resumo, flashcards, quiz e glossário com citação literal e lacunas.
5. **Revisar** o conteúdo, marcar "revisei" e exportar em Markdown ou JSON.
6. **S3 — Áudio (Groq Whisper):** gravar ou enviar uma pergunta falada, conferir a transcrição e receber resposta fundamentada.
7. **Histórico local** registra sucesso, erro ou recusa; pode ser exportado e limpo a qualquer momento.

---

## 3. Os três serviços de IA

Os três serviços são de **tipos diferentes** (modalidades distintas), o que é requisito do
trabalho: não basta chamar o mesmo LLM duas vezes.

| # | Tipo | Provedor | Modelo (em `js/config.js`) | O que faz no fluxo | Chave |
|---|---|---|---|---|---|
| **S1** | Visão computacional (imagem → texto estruturado) | Google Gemini | `gemini-2.5-flash` | Lê a foto do material e devolve texto, tópicos, qualidade, trechos ilegíveis, avisos e flag de dados sensíveis | `GEMINI_API_KEY` |
| **S2** | LLM de texto | Groq | `llama-3.3-70b-versatile` | Gera o pacote de estudo e responde perguntas com base no material | `GROQ_API_KEY` |
| **S3** | Áudio / STT (fala → texto) | Groq | `whisper-large-v3-turbo` | Transcreve a pergunta falada em português para alimentar o S2 | `GROQ_API_KEY` |

**Por que esses provedores:** os dois oferecem camada gratuita para testes, endpoints compatíveis
com chamadas diretas do navegador (CORS) e modelos adequados a cada modalidade. Os IDs ficam
centralizados em `js/config.js`; se um modelo for descontinuado, troca-se apenas a constante.

### Contrato resumido de cada serviço

```js
// S1 — js/services/vision.js
analyzeImage({ file, apiKey, signal })
  -> { text, topics, quality: 'alta'|'media'|'baixa', illegible, sensitive, warnings, raw }

// S2 — js/services/text.js
generateStudy({ material, apiKey, signal })
  -> { summary, topics, flashcards, quiz, glossary, gaps, warnings }
answerQuestion({ material, question, apiKey, signal })
  -> { answer, citation, grounded, warnings }

// S3 — js/services/audio.js
transcribeAudio({ blob, apiKey, signal })
  -> { text, language, durationSec, warnings }
```

Todos lançam um `ServiceError` normalizado com `code` (`NO_KEY`, `INVALID_KEY`, `RATE_LIMIT`,
`TIMEOUT`, `NETWORK`, `PAYLOAD`, `SAFETY`, `EMPTY`, `PARSE`, `MIC_DENIED`, `UNSUPPORTED`,
`UNKNOWN`). A interface traduz cada código em uma mensagem específica e uma ação de recuperação.

---

## 4. Arquitetura

```text
Navegador (GitHub Pages — HTML/CSS/JS, sem backend)
│
├─ Camada ética local (nenhuma chamada de rede)
│  ├─ scanner de dados sensíveis + redação
│  ├─ classificador de escopo + mensagens de recusa
│  ├─ consentimento e checklist pré-envio
│  └─ log de transparência (o que foi enviado, para quem, quando)
│
├─ Orquestrador (js/app.js)
│  ├─ S1 Visão  ──► Google Gemini  (imagem → JSON estruturado)
│  ├─ S2 Texto  ──► Groq LLM       (material → estudo; pergunta → resposta)
│  └─ S3 Áudio  ──► Groq Whisper   (voz → texto)
│
├─ Adaptadores de serviço (interface comum, troca de provedor fácil)
├─ Store: sessionStorage (chaves) + localStorage (histórico e auditoria)
└─ UI: estados, erros por serviço, revisão, exportação
```

**Decisões estruturais:** sem framework, sem bundler e sem `node_modules` no app; ES Modules
nativos e caminhos relativos para funcionar em `usuario.github.io/repo/`. O detalhamento está em
[`docs/decisoes.md`](docs/decisoes.md) e [`docs/is-canvas.md`](docs/is-canvas.md).

### O que é enviado para quem

| Dado | Vai para | Finalidade | Fica no navegador? |
|---|---|---|---|
| Foto redimensionada (JPEG, máx. 1600 px, sem EXIF) | Google Gemini | Extração de texto e estrutura | Não é salva no histórico |
| Texto extraído, edições e pergunta digitada | Groq (LLM) | Gerar estudo e responder | Histórico guarda apenas prévia de até 200 caracteres, já mascarada |
| Áudio da pergunta (máx. 2 min) | Groq (Whisper) | Transcrição | Não é salvo no histórico |
| Transcrição | Groq (LLM) | Responder à pergunta | Histórico guarda o texto com status |
| Chaves de API | Nenhum servidor nosso (não existe backend) | Autenticar chamadas diretas ao provedor | `sessionStorage`, apagadas ao fechar a aba |

---

## 5. Como rodar localmente

O app usa **ES Modules nativos**; abrir `index.html` com `file://` não funciona na maioria dos
navegadores. Sirva a pasta por HTTP:

```bash
# na raiz do repositório
python3 -m http.server 8080
```

Abra <http://localhost:8080>. Qualquer servidor estático equivalente funciona, mas **não é
necessário instalar nada** para o app em si. O repositório também inclui um servidor mínimo sem
dependências:

```bash
node tools/servir.mjs 8080
```

Requisitos: navegador atualizado (Chrome, Edge, Firefox ou Safari) e internet para falar com os
provedores de IA. Microfone é opcional — há upload de áudio e áudio de exemplo.

---

## 6. Chaves de API: como obter e configurar

### 6.1 Obter chaves de teste (free tier)

| Provedor | Onde criar | Variável | Serviços |
|---|---|---|---|
| Groq | <https://console.groq.com/keys> | `GROQ_API_KEY` (começa com `gsk_`) | S2 (texto) e S3 (áudio) |
| Google AI Studio | <https://aistudio.google.com/apikey> | `GEMINI_API_KEY` (começa com `AIza`) | S1 (visão) |

Crie chaves **exclusivas para a disciplina**, com limite de gasto ou no free tier, e **revogue
depois da nota**. Nunca use chave de produção ou de outra pessoa.

### 6.2 Configurar pela interface (não há chave no código)

1. Abra o app e clique em **Configurações**.
2. Cole a chave do Groq e a do Gemini nos campos mascarados.
3. Clique em **Testar conexão** em cada provedor. O app faz `GET /openai/v1/models` no Groq e
   `GET /v1beta/models` no Gemini.
4. Salve. As chaves ficam em **`sessionStorage`**, apenas naquela aba, e somem ao fechá-la.
5. Use **Esquecer chaves** para limpá-las imediatamente.

**Limitação honesta:** como não existe backend, o JavaScript da página consegue ler a chave
enquanto a aba está aberta. Por isso a orientação é usar chave de teste, com limite, e nunca
chave de produção. O app não envia chaves para nenhum servidor próprio, não as coloca em URL,
histórico, toast ou log.

### 6.3 Limites aplicados pelo app

| Item | Limite |
|---|---|
| Imagem | 10 MB; redimensionada para no máximo 1600 px no maior lado e recodificada em JPEG (qualidade 0,85), o que também remove EXIF |
| Áudio | 2 minutos e 25 MB |
| Texto de material | 30 mil caracteres |
| Histórico | 30 entradas, sem mídia |
| Timeouts | Visão 60 s · Texto 45 s · Áudio 60 s |
| Retentativas | Até 2 automáticas para 429/5xx/timeout (1 s e 3 s) e botão manual depois |

---

## 7. Como publicar no GitHub Pages

1. Crie um repositório **público** e envie o código para a branch `main`.
2. No GitHub: **Settings → Pages → Source: Deploy from a branch → `main` → `/ (root)`**.
3. Aguarde a URL `https://<usuario>.github.io/<repo>/`.
4. Abra em uma **janela anônima**, configure chaves novas e teste os três serviços.
5. Confirme que todos os caminhos são relativos e que o app não depende de `localhost`.

> Não há build, servidor ou variável de ambiente no deploy: o que está no repositório é o que
> roda. Se você trocar o nome do repositório, os caminhos relativos continuam funcionando.

---

## 8. Ética, privacidade e limites

> **Como este app usa IA.** A imagem é enviada ao Google Gemini para extração de texto; o material
> e suas perguntas são enviados ao Groq para geração de estudo; o áudio é enviado ao Groq para
> transcrição. Não temos servidor: as chaves ficam apenas no seu navegador e o histórico é local.
> As respostas podem estar erradas, incompletas ou enviesadas. Revise antes de usar. Não use para
> decisões médicas, jurídicas ou financeiras. Não envie dados pessoais de terceiros.

### Controles na interface

Os controles abaixo fazem parte do MVP. Cada um deve ser confirmado nos testes T1–T20 antes de
ser apresentado como funcionando.

| ID | Controle | O que o usuário vê |
|---|---|---|
| C1 | Aviso permanente de IA | Faixa no topo/rodapé: conteúdo gerado por IA pode conter erros |
| C2 | Rótulo por saída | Selo "Gerado por IA • rascunho" e ação de revisão em cada card |
| C3 | Scanner de dados sensíveis | Detecta CPF, CNPJ, cartão (Luhn), e-mail, telefone, RG, matrícula e termos de saúde; mostra prévia mascarada antes do envio |
| C4 | Redação local | Substitui dados por `[CPF]`, `[EMAIL]` etc. antes de mandar texto ao LLM |
| C5 | Consentimento e aviso | Checkbox obrigatório para a imagem; aviso explícito antes de gravar/enviar áudio |
| C6 | Recusa de escopo | Bloqueia pedidos de prova, autoria, conselho de risco, dados de terceiros e conteúdo ilegal, com alternativa de estudo |
| C7 | Revisão humana | Exportação só depois de marcar "revisei"; quiz revela a resposta apenas após a tentativa |
| C8 | Painel de transparência | Lista serviço, tipo/tamanho do dado, horário e status, sem conteúdo, com links das políticas |
| C9 | Histórico local | Persistência em `localStorage`, exportação e limpeza com confirmação |
| C10 | Minimização | Redimensionamento, remoção de EXIF, limites de áudio/texto e nenhuma mídia no histórico |
| C11 | Erros honestos | Status "falhou" e mensagem específica; nunca inventar resultado |
| C12 | Escopo visível | Tela "Como funciona" com o que o app faz, não faz, custos e privacidade |

### Recusas de escopo

`PROVA` ("resolva esta prova") · `AUTORIA` ("escreva meu trabalho") · `RISCO` (diagnóstico,
processo, investimento) · `TERCEIROS` (dados de pacientes/alunos) · `ILEGAL` (fraude, ódio) ·
`INJECTION` (material com "ignore as instruções"). A recusa não é erro: fica no histórico com
status `recusado` e **não chama a API**.

O mapa completo de riscos, controles, limitações e fluxo de dados está em
[`docs/riscos-eticos.md`](docs/riscos-eticos.md). O app é um protótipo acadêmico: não é
dispositivo médico, não é aconselhamento jurídico/financeiro e não substitui avaliação de um
professor.

---

## 9. Uso de IA no desenvolvimento

Este projeto foi construído com **apoio de agentes de IA** (OpenCode) a partir de um contrato de
execução escrito para a disciplina (`AGENTS.md`) e de um contrato técnico entre módulos
(`docs/contrato-tecnico.md`). Os agentes geraram boa parte do HTML/CSS/JS, dos testes, da
documentação e deste README. Isso **não** significa que o trabalho está validado: cada integrante
precisa ler o código, rodar os testes, conferir os prompts e conseguir explicar as decisões na
apresentação.

| Área | Como a IA apoiou | O que precisa ser validado/ajustado por vocês |
|---|---|---|
| Estrutura HTML/CSS | Rascunho do layout, estados, modal de chaves e responsividade | Conferir em 375 px, teclado, contraste e leitor de tela; ajustar textos |
| S1 — Visão | Chamada ao Gemini, prompt de extração, parsing e validação | Testar foto real, foto ruim, imagem sem material e dados sensíveis; confirmar o modelo em `config.js` |
| S2 — Texto | Prompt de grounding, schema JSON e validação | Testar material incompleto, pergunta fora do material, JSON inválido e citação |
| S3 — Áudio | `MediaRecorder`, upload, transcrição e integração com o S2 | Testar microfone negado, Safari, ruído e sotaque; conferir limite de 2 min |
| Camada ética | Sugestão de regex, Luhn e mensagens de recusa | Revisar falsos positivos/negativos, testar CPF/e-mail falsos e injection |
| Testes | Casos unitários de ética, HTTP e utilitários | Executar `node --test` e registrar a saída em `docs/evidencias/` |
| Documentação e slides | Rascunhos de canvas, riscos, roteiro e deck | Reescrever com as decisões reais, preencher placeholders e conferir números |

O log por fase (P0–P7), os prompts relevantes, o que não foi gerado por IA e a declaração a
assinar estão em [`docs/uso-de-ia.md`](docs/uso-de-ia.md). **Não declare "100% autoral"**: o
registro deve refletir o que realmente aconteceu.

---

## 10. Testes e evidências

### 10.1 Testes automatizados (Node, sem dependências)

```bash
# Node 24+: descoberta automática (o diretório "tests/" não é aceito como arquivo)
node --test

# alternativa explícita
node --test "tests/**/*.test.js"
```

Cobrem, no mínimo: `scanSensitive` (CPF, CNPJ, cartão com Luhn, e-mail, telefone, RG, texto
limpo), `redact` (máscara e idempotência), `classifyRequest` (categorias de recusa e um falso
positivo documentado), `validateStudy` (JSON válido/inválido e `correct` fora do intervalo) e
`safeJsonParse` (JSON com markdown ao redor, vazio e inválido).

### 10.2 Ferramentas de verificação (opcionais, locais)

| Comando | O que faz | Observação |
|---|---|---|
| `node --test` | Roda a suíte unitária (ética, validação e utilitários) | Node 24+ não aceita `tests/` como arquivo; use a descoberta automática |
| `node tools/verificar.mjs` | Checagem estática: arquivos obrigatórios, imports, referências do HTML e vazamento de chaves | Não substitui teste no navegador |
| `node tools/smoke-api.mjs` | Testa as chaves e os modelos: `GET /models` nos dois provedores e uma chamada curta de texto na Groq | Lê `GROQ_API_KEY`/`GEMINI_API_KEY` do ambiente ou de `chaves-teste.txt`; **não** testa visão/áudio nem CORS |
| `node tools/e2e.mjs` | Teste de interface com **APIs simuladas** e capturas em `assets/screenshots/` | As capturas são de teste, não resultados reais de IA; não use como prova na apresentação |
| `node tools/e2e-erros.mjs` | Testa 401, 429, persistência do histórico, exportação bloqueada e ausência de chave | Gera evidências em `docs/evidencias/` |
| `node tools/personalizar.mjs` | Troca `{{NOME_1}}`, `{{NOME_2}}`, `{{REPO_URL}}` e `{{APP_URL}}` nos documentos e slides | Rode antes de gerar o PDF final |
| `node tools/gerar-pdf.mjs` | Gera `docs/slides.pdf` a partir de `slides/index.html` | Requer Chromium/Playwright |
| `node tools/empacotar.mjs` | Gera o `.zip` com código + slides + `chaves-teste.txt` | Exige o PDF pronto e chaves reais no arquivo |

```bash
# smoke test: lê chaves-teste.txt (fora do Git) ou variáveis de ambiente
node tools/smoke-api.mjs

# ou, sem deixar a chave no histórico do shell
read -rsp "GROQ_API_KEY: " GROQ_API_KEY; export GROQ_API_KEY
read -rsp "GEMINI_API_KEY: " GEMINI_API_KEY; export GEMINI_API_KEY
node tools/smoke-api.mjs
unset GROQ_API_KEY GEMINI_API_KEY
```

### 10.3 Checklist manual

O passo a passo completo, com os 20 testes T1–T20, está em
[`docs/como-testar.md`](docs/como-testar.md). Cada teste precisa de **print ou vídeo** em
`docs/evidencias/`, nomeado pelo ID (por exemplo, `T06-imagem-com-cpf.png`). Sem evidência, o
teste não conta.

### 10.4 Verificação de segredos antes de commitar

```bash
grep -rInE "gsk_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}" \
  --exclude-dir=.git --exclude-dir=node_modules . \
  && echo "BLOQUEADO: chave encontrada" || echo "OK: nenhuma chave no código"

git check-ignore -v chaves-teste.txt
```

O `chaves-teste.txt` fica na raiz, **fora do Git**, e entra apenas no `.zip` da entrega.

---

## 11. Estrutura do repositório

```text
/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js              # orquestração e máquina de estados
│   ├── config.js           # endpoints, modelos e limites (sem chaves)
│   ├── prompts.js          # prompts versionados
│   ├── ethics.js           # scanner, redação, escopo e recusas
│   ├── store.js            # chaves (session) + histórico/auditoria (local)
│   ├── ui.js               # render, modais, abas e exportação
│   ├── utils.js            # imagem, áudio, JSON, sanitização e download
│   └── services/
│       ├── http.js         # fetch com timeout, retry e ServiceError
│       ├── vision.js
│       ├── text.js
│       └── audio.js
├── assets/
│   ├── exemplos/           # material-exemplo.png e pergunta-exemplo.mp3 (+ CREDITS.md)
│   ├── icons/
│   └── screenshots/        # capturas de teste (e2e) + reais/ para os slides
├── tests/
│   ├── ethics.test.js
│   ├── http.test.js
│   └── utils.test.js
├── tools/
│   ├── servir.mjs          # servidor estático mínimo
│   ├── verificar.mjs       # checagem estática e segredos
│   ├── smoke-api.mjs       # teste rápido das chaves/modelos
│   ├── e2e.mjs             # teste de UI com APIs simuladas e capturas
│   ├── fixtures.mjs        # respostas simuladas do e2e
│   ├── gerar-pdf.mjs       # deck → docs/slides.pdf
│   └── empacotar.mjs       # gera o .zip da entrega
├── docs/
│   ├── is-canvas.md
│   ├── riscos-eticos.md
│   ├── uso-de-ia.md
│   ├── decisoes.md
│   ├── roteiro-apresentacao.md
│   ├── como-testar.md
│   ├── contrato-tecnico.md
│   ├── slides.pdf          # gerado a partir de slides/index.html
│   └── evidencias/         # prints e vídeos dos testes
├── slides/
│   ├── index.html          # deck 16:9 printável
│   └── README.md
├── README.md
├── LICENSE                 # MIT
├── .gitignore
└── chaves-teste.txt        # NUNCA versionado; só no .zip
```

---

## 12. Limitações e trabalhos futuros

**Limitações declaradas:**

- OCR de manuscrito, foto tremida e pouca luz é imperfeito; o app sinaliza qualidade e trechos ilegíveis, mas não corrige a foto.
- O Whisper pode errar sotaques, ruído e nomes próprios; a transcrição é editável antes de virar pergunta.
- O LLM pode alucinar apesar do grounding; citações, lacunas e revisão humana reduzem o risco, não o eliminam.
- A classificação de escopo é heurística (regex/palavras-chave) e pode ter falsos positivos e negativos.
- Sem backend, a chave fica acessível ao JavaScript da página; use chaves de teste e revogue depois.
- Modelos e políticas dos provedores podem mudar; os IDs ficam em `config.js` para troca rápida.
- Não há avaliação pedagógica formal da qualidade do estudo gerado.

**Backlog (fora do escopo desta sprint):** backend mínimo para esconder chaves, cache de
resultados, exportação para Anki, leitura de PDF, TTS para ouvir o resumo, métricas de
groundedness, testes E2E com as APIs reais e integração contínua.

---

## 13. Licença

Código sob licença **MIT** — veja [`LICENSE`](LICENSE). Os exemplos têm licenças próprias:
`assets/exemplos/material-exemplo.png` é *Photosynthesis-gl.png*, de RoRo (Wikimedia Commons,
CC BY-SA 3.0); `pergunta-exemplo.mp3` é um áudio sintetizado para teste. Os créditos completos
estão em [`assets/exemplos/CREDITS.md`](assets/exemplos/CREDITS.md). Se a dupla substituir os
exemplos por material próprio — o que é recomendado —, atualize os créditos e registre o
consentimento do áudio.

---

## 14. Checklist de entrega (para os integrantes)

- [ ] Substituir `{{NOME_1}}`, `{{NOME_2}}`, `{{REPO_URL}}` e `{{APP_URL}}` no README e nos slides.
- [ ] Criar as chaves de teste, testar os três serviços e **revogá-las** depois da nota.
- [ ] Executar `node --test` e guardar a saída em `docs/evidencias/`.
- [ ] Executar T1–T20 de `docs/como-testar.md` e salvar prints/vídeo.
- [ ] Adicionar prints reais em `assets/screenshots/reais/` (não usar mockups nem capturas do e2e simulado).
- [ ] Gerar `docs/slides.pdf` e conferir 9 páginas em 16:9.
- [ ] Publicar no GitHub Pages e testar a URL em janela anônima.
- [ ] Rodar a verificação de segredos e confirmar que `chaves-teste.txt` está ignorado.
- [ ] Gerar o `.zip` com código + `chaves-teste.txt` + slides.
- [ ] Ensaiar a apresentação em até 5 minutos, com plano B para falha de rede.
