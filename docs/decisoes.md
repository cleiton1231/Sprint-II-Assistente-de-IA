# Decisões de arquitetura e escopo — EstudoAtivo

**Sprint 3 (TI2) · Integrantes:** {{NOME_1}} e {{NOME_2}}
**Última atualização:** 2026-12-04
**Formato:** registro curto de decisão (contexto → decisão → alternativas → consequências)

> Este arquivo explica **por que** o projeto é como é. Se uma decisão mudar, adicione uma nova
> entrada com data em vez de apagar a anterior. A apresentação e a seção de perguntas do roteiro
> se apoiam nestes registros.

---

## D1 — Aplicação 100% client-side, sem backend

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o requisito é um MVP em HTML/CSS/JS publicado em hospedagem estática, com prazo curto e sem infraestrutura.
- **Decisão:** todo o processamento de orquestração, ética e armazenamento acontece no navegador. As chamadas vão direto do navegador aos provedores de IA.
- **Alternativas descartadas:**
  - Backend próprio para esconder chaves: exigiria servidor, deploy, autenticação e custo; fora do escopo.
  - Função serverless como proxy: resolveria a chave, mas adicionaria conta, segredo e limite de tempo; complexidade desproporcional para a sprint.
- **Consequências:**
  - ✅ Deploy trivial, sem custo de infraestrutura, sem banco de dados.
  - ✅ Privacidade por arquitetura: o projeto não recebe nem armazena dados.
  - ⚠️ A chave fica acessível ao JavaScript da página; por isso é obrigatório usar chave de teste.
  - ⚠️ Não há cota por usuário, cache compartilhado ou auditoria do lado do servidor.
  - ⚠️ Depende de CORS e da disponibilidade direta dos provedores.

---

## D2 — Chaves de API em `sessionStorage`, fornecidas pela interface

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** sem backend, é preciso guardar a chave em algum lugar do navegador durante o uso.
- **Decisão:** a chave é digitada no modal de configurações, mantida em `sessionStorage` (`estudoAtivo.keys.v1`) e apagada ao fechar a aba. Nunca vai para `localStorage`, cookie, URL, histórico, log ou repositório.
- **Alternativas descartadas:**
  - `localStorage`: persistiria a chave por semanas em computador compartilhado; risco maior.
  - Chave fixa no código: viola a regra de ouro e expõe a chave no repositório público.
  - Variável de ambiente no deploy estático: não existe runtime de servidor para ler o segredo.
- **Consequências:**
  - ✅ A chave some ao fechar a aba; recarregar a página na mesma aba mantém a chave.
  - ✅ O usuário pode esquecer as chaves com um clique.
  - ⚠️ É preciso reconfigurar a cada nova sessão — atrito aceito em troca de segurança.
  - ⚠️ Sem backend, não há como impedir que o JavaScript da página leia a chave. O modal avisa e recomenda chave de teste com limite.

---

## D3 — Três serviços de IA de modalidades diferentes

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o critério de avaliação exige três serviços de IA e a rubrica valoriza tipos distintos integrados ao fluxo principal.
- **Decisão:**
  - **S1 Visão:** imagem → texto estruturado (Gemini).
  - **S2 Texto:** material → estudo e pergunta → resposta (Groq LLM).
  - **S3 Áudio:** fala → texto (Groq Whisper).
- **Alternativas descartadas:**
  - Usar o mesmo LLM para resumir e responder e chamar de "dois serviços": é o mesmo tipo, não conta.
  - Geração de imagem: não agrega ao fluxo de estudo e seria mais um serviço de saída, não de entrada.
  - Classificação/embeddings: exigiria infraestrutura e não resolve a dor principal.
- **Consequências:**
  - ✅ Cada serviço tem papel claro e verificável na jornada.
  - ✅ A demo mostra três modalidades em sequência.
  - ⚠️ Mais superfícies de erro e mais custo/latência; mitigado com erros específicos, limites e retry.
  - ⚠️ Dependência de dois provedores diferentes.

---

## D4 — Groq para texto/áudio e Google Gemini para visão

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** era preciso escolher provedores com free tier, chamada direta do navegador e bons modelos para cada modalidade.
- **Decisão:** Groq para `llama-3.3-70b-versatile` (texto) e `whisper-large-v3-turbo` (áudio); Google Gemini para `gemini-2.5-flash` (visão). IDs centralizados em `js/config.js`.
- **Alternativas descartadas:**
  - Um único provedor para tudo: reduziria a diversidade de tipos e poderia limitar a qualidade da visão ou do áudio.
  - Modelos locais no navegador: tamanho, download e desempenho inviáveis para o prazo e para celular.
  - OpenAI/Anthropic: boas opções, mas sem a combinação de free tier e STT usada aqui.
- **Consequências:**
  - ✅ Groq é rápido e cobre texto + Whisper; Gemini lê imagens bem.
  - ✅ Trocar de modelo é uma edição de constante.
  - ⚠️ Duas contas e duas chaves para o usuário configurar.
  - ⚠️ Políticas, limites e nomes de modelo podem mudar; é necessário smoke test antes da demo.

---

## D5 — Histórico em `localStorage`, sem mídia, com limite de 30 itens

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o usuário precisa ver o que aconteceu na sessão, mas armazenar imagem/áudio aumentaria o risco e o consumo de quota.
- **Decisão:** histórico e auditoria em `localStorage` (`estudoAtivo.history.v1`, `estudoAtivo.audit.v1`), com schema versionado, no máximo `CONFIG.limits.historyMax` (30) entradas e `inputPreview` de até 200 caracteres já mascarado. Nenhuma mídia é salva.
- **Alternativas descartadas:**
  - IndexedDB para mídia: complexidade e risco sem benefício para o MVP.
  - Sem histórico: falharia no critério de persistência e na recuperação de erros.
  - Backend de histórico: exigiria conta e backend, fora do escopo.
- **Consequências:**
  - ✅ Histórico persiste após reload e pode ser exportado/limpo.
  - ✅ Vazamento limitado a texto curto e mascarado.
  - ⚠️ Qualquer pessoa com acesso ao navegador lê o histórico; a UI avisa sobre computador compartilhado.
  - ⚠️ `QuotaExceededError` precisa ser tratado sem quebrar a tela.

---

## D6 — Sem framework e sem bundler

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o requisito é HTML/CSS/JS e o deploy é estático; o prazo não comporta configurar toolchain.
- **Decisão:** ES Modules nativos, CSS único, caminhos relativos e nenhuma dependência de runtime. Nada de React, Vue, Vite ou `node_modules` no app.
- **Alternativas descartadas:**
  - React/Vite: facilitaria componentes, mas adicionaria build, dependências e um passo a mais no deploy.
  - jQuery ou biblioteca de UI: desnecessário para o tamanho do MVP.
- **Consequências:**
  - ✅ Deploy é copiar arquivos; funciona em GitHub Pages sem build.
  - ✅ Menos superfície de dependência e supply chain.
  - ⚠️ Renderização e estado são manuais; exige disciplina para não usar `innerHTML` com saída de modelo.
  - ⚠️ Não abrir via `file://`; é preciso servir por HTTP.

---

## D7 — Grounding obrigatório, validação de schema e revisão humana

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** alucinação é o risco mais direto de dano pedagógico.
- **Decisão:** o prompt exige que todo tópico, flashcard e questão cite um trecho literal; o que não estiver no material vira "não consta no material" em `lacunas`. O cliente valida o JSON (`validateStudy`) e a exportação só é liberada após "Revisei o conteúdo".
- **Alternativas descartadas:**
  - Confiar apenas no prompt: reduz, mas não impede alucinação.
  - Confiar apenas na validação de schema: garante formato, não veracidade.
  - Exportar automaticamente: eliminaria o humano no loop.
- **Consequências:**
  - ✅ A saída é auditável e o aluno vê a fonte.
  - ✅ JSON inválido não quebra a tela: mostra texto bruto com aviso.
  - ⚠️ Citação literal não prova que a interpretação está correta.
  - ⚠️ A revisão humana pode ser feita de forma superficial; a UI precisa deixar o risco explícito.

---

## D8 — Camada ética local determinística + instrução no system prompt

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** era necessário detectar dados sensíveis e recusar escopos antes de gastar chamadas e expor dados.
- **Decisão:** `js/ethics.js` puro e testável em Node: `scanSensitive`, `redact`, `classifyRequest`, `injectionHint`, `REFUSALS`. As mesmas regras aparecem no system prompt, como segunda barreira.
- **Alternativas descartadas:**
  - Usar outro LLM como moderador: custo, latência e opacidade; não adequado ao MVP.
  - Só prompt: não bloqueia antes do envio e não é testável offline.
  - Só regex: não entende contexto; por isso é complementado pelo prompt.
- **Consequências:**
  - ✅ A recusa acontece **antes** da rede e fica registrada no histórico.
  - ✅ Testes unitários rápidos, sem chave.
  - ⚠️ Heurística tem falsos positivos e negativos; documentado como limitação.
  - ⚠️ Precisa de manutenção se surgirem novos padrões de dado/abuso.

---

## D9 — Erros normalizados com `ServiceError` e retry limitado

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** cada provedor falha de forma diferente (HTTP, timeout, rede, conteúdo bloqueado, áudio negado).
- **Decisão:** `js/services/http.js` converte falhas em `ServiceError` com `{ service, code, message, retryable, retryAfterMs, cause }`. A UI mapeia código → mensagem em PT-BR + ação. Retry automático apenas para 429/5xx/timeout, até 2 tentativas (1 s e 3 s), depois botão manual.
- **Alternativas descartadas:**
  - Deixar `fetch` cru na UI: espalharia tratamento e mensagens inconsistentes.
  - Retry infinito: pioraria 429 e custo.
  - Engolir erro e mostrar resultado vazio: desonesto e perigoso.
- **Consequências:**
  - ✅ Mensagens específicas e testáveis; estado "falhou" no histórico.
  - ✅ Erro não apaga conteúdo já gerado.
  - ⚠️ Precisa manter o mapa de códigos alinhado com `config.js` e com a UI.

---

## D10 — Limites de payload e pré-processamento de imagem

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** imagens de celular são grandes, contêm EXIF e podem estourar tempo/custo.
- **Decisão:** aceitar até 10 MB; redimensionar para no máximo 1600 px no maior lado; recodificar em JPEG 0,85 via canvas (o que remove EXIF); áudio até 2 min/25 MB; material até 30 mil caracteres.
- **Alternativas descartadas:**
  - Enviar o arquivo original: mais lento, mais caro e com metadados desnecessários.
  - Compressão no servidor: não há servidor.
  - Sem limite: risco de timeout e de custo inesperado.
- **Consequências:**
  - ✅ Menor exposição de metadados e chamadas mais rápidas.
  - ✅ Feedback claro de payload grande.
  - ⚠️ A redução pode piorar a leitura de textos muito pequenos; a UI sinaliza baixa qualidade.

---

## D11 — Modelos e endpoints centralizados em `config.js`

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** modelos são descontinuados e nomes mudam.
- **Decisão:** `js/config.js` guarda provedores, modelos, URLs, limites, timeouts, chaves de storage e mensagens de erro. Nenhuma string de modelo espalhada pelo código.
- **Alternativas descartadas:**
  - Hardcode em cada serviço: manutenção cara e erro fácil.
  - Painel de configuração de modelo para o usuário: escopo desnecessário e risco de confusão.
- **Consequências:**
  - ✅ Troca de modelo em um lugar; smoke test valida.
  - ✅ Limites consistentes entre UI e serviços.
  - ⚠️ `config.js` é público (como todo o app); não pode conter segredo.

---

## D12 — Escopo fechado: sem login, backend, banco, pagamentos ou colaboração

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o prazo e a rubrica priorizam os três serviços funcionando, ética e publicação.
- **Decisão:** não implementar login, backend, banco, pagamentos, colaboração em tempo real, correção de provas, upload de vídeo, fine-tuning ou app nativo. O backlog fica registrado no README.
- **Alternativas descartadas:**
  - "Um pouquinho de cada": diluiria o esforço e colocaria o caminho crítico em risco.
  - Login social: não há backend para validar sessão.
- **Consequências:**
  - ✅ Foco no que vale nota.
  - ✅ Menos riscos de segurança e privacidade.
  - ⚠️ Não há sincronização entre dispositivos nem histórico compartilhado.
  - ⚠️ A chave precisa ser reconfigurada em cada aba/sessão.

---

## D13 — Tema EstudoAtivo assumido por ausência de Atividade I

- **Data:** 2026-12-04
- **Status:** aceita (revisar se a disciplina fornecer outro tema)
- **Contexto:** não há Atividade I neste diretório nem tema informado no início da execução.
- **Decisão:** seguir o tema padrão **EstudoAtivo** e registrar a suposição. O canvas é novo e completo; não há evolução inventada.
- **Alternativas descartadas:**
  - Esperar indefinidamente por definição: travaria a execução.
  - Inventar uma Atividade I: desonesto e arriscado na arguição.
- **Consequências:**
  - ✅ O trabalho avançou com escopo coerente.
  - ⚠️ Se o tema real for outro, canvas, prompts, exemplos e slides precisam ser refeitos.
  - ⚠️ A apresentação deve dizer explicitamente "canvas novo", não "evolução".

---

## D14 — Placeholders de identidade e URLs não são preenchidos por agentes

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** nomes, repositório e URL publicada são dados humanos e não podem ser inventados.
- **Decisão:** usar `{{NOME_1}}`, `{{NOME_2}}`, `{{REPO_URL}}` e `{{APP_URL}}` no README, docs e slides. Os integrantes substituem antes de entregar.
- **Alternativas descartadas:**
  - Inventar nomes/URLs: geraria entrega errada e links quebrados.
  - Deixar em branco: difícil de localizar depois.
- **Consequências:**
  - ✅ Nenhuma informação falsa é publicada.
  - ⚠️ É obrigatório rodar uma busca por `{{` antes da entrega.
  - ⚠️ O último slide só cumpre o requisito depois da substituição.

---

## D15 — Prints reais nos slides, com placeholder visual até serem adicionados

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** a rubrica valoriza telas reais; mockups podem ser confundidos com o app pronto.
- **Decisão:** o deck reserva quatro molduras para `assets/screenshots/reais/01-material.png`, `02-estudo.png`, `03-voz.png` e `06-historico.png`. A subpasta `reais/` separa as capturas finais das capturas automáticas do `tools/e2e.mjs` (que usam APIs simuladas). Enquanto os arquivos não existem, aparece um aviso com o caminho e as instruções. Nenhum mockup é apresentado como tela real.
- **Alternativas descartadas:**
  - Gerar imagens sintéticas do app: violaria a honestidade da demo.
  - Deixar espaços vazios: o PDF ficaria incompleto sem indicação.
- **Consequências:**
  - ✅ A falta de print é visível e corrigível.
  - ✅ Os prints são de telas reais, sem chave visível.
  - ⚠️ O PDF final só fica pronto depois de capturar e inserir as imagens.

---

## D16 — CSP restritiva, sem CDN e sem fontes externas

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** a saída do modelo é conteúdo não confiável e o app lida com uma chave no navegador.
- **Decisão:** CSP via `<meta>` permitindo `'self'` e apenas os dois domínios de API em `connect-src`; sem analytics, CDN, fontes externas ou scripts de terceiros; `referrerpolicy="no-referrer"`.
- **Alternativas descartadas:**
  - CDN para bibliotecas: reduziria código, mas ampliaria a superfície de confiança.
  - Google Fonts: dependência externa desnecessária; a pilha de fontes do sistema basta.
- **Consequências:**
  - ✅ Menos risco de XSS e de vazamento de referência.
  - ✅ Deploy autocontido.
  - ⚠️ A CSP precisa ser testada após mudanças de provedor/endpoint; um domínio faltante quebra o serviço.

---

## D17 — Exportação em Markdown e JSON, somente após revisão

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o aluno precisa levar o estudo para fora do app sem transformar rascunho em verdade.
- **Decisão:** exportar Markdown legível e JSON estruturado, com nome `estudo-ativo-AAAA-MM-DD`, bloqueado até marcar "Revisei o conteúdo". A exportação não inclui chaves.
- **Alternativas descartadas:**
  - PDF gerado no navegador: mais complexo e sem ganho para o MVP.
  - Exportação automática: contraria o humano no loop.
- **Consequências:**
  - ✅ Formato aberto e fácil de conferir.
  - ⚠️ O Markdown precisa ser gerado com cuidado para não interpretar conteúdo do modelo como HTML.

---

## D18 — Comando de teste e semântica de sessão alinhados ao ambiente

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o Node 24 não aceita `node --test tests/` (diretório como arquivo) e o `sessionStorage` não é apagado por um reload: ele pertence à aba e some quando a aba é fechada. A primeira versão do checklist tratava esses dois pontos de forma ambígua.
- **Decisão:** documentar `node --test` (descoberta automática) como comando principal, com `node --test "tests/**/*.test.js"` como alternativa. No teste T14, esperar que as chaves **continuem** após F5 na mesma aba e **sumam** ao fechar a aba; o histórico permanece nos dois casos.
- **Alternativas descartadas:**
  - Manter `node --test tests/`: quebra em Node 24.
  - Dizer que as chaves somem no reload: ensinaria o comportamento errado e faria um teste correto parecer falha.
- **Consequências:**
  - ✅ Comandos funcionam no ambiente atual.
  - ✅ O checklist descreve o comportamento real do navegador.
  - ⚠️ Em versões antigas de Node, o comando pode variar; o README explica a alternativa explícita.

---

## Resumo das consequências aceitas

| Consequência | Decisão que a causa | Como explicamos na apresentação |
|---|---|---|
| Chave visível ao JS da página | D1, D2 | "Sem backend, usamos chave de teste com limite; o modal avisa e permite esquecer." |
| Reconfigurar chave a cada sessão | D2 | "É o preço de não persistir segredo no navegador." |
| Mais erros possíveis | D3, D9 | "Cada serviço tem erro específico, retry e status no histórico." |
| Sem sincronização entre dispositivos | D5, D12 | "O histórico é local e apagável; não há conta." |
| Renderização manual | D6 | "Menos dependências, mais cuidado com sanitização." |
| Heurística de escopo imperfeita | D8 | "Documentamos falsos positivos e usamos o prompt como segunda barreira." |
| Placeholders no deck | D14 | "São preenchidos pelos integrantes antes da entrega." |

---

## Pendências de decisão (para os integrantes)

- [ ] Confirmar o tema (EstudoAtivo ou outro) e atualizar D13 se necessário.
- [ ] Confirmar os modelos em `config.js` com uma chave real antes da demo.
- [ ] Decidir se o áudio de exemplo sintetizado será substituído por uma gravação da própria dupla (recomendado, sem voz de terceiros) e atualizar `assets/exemplos/CREDITS.md`.
- [ ] Definir os nomes dos arquivos de evidência e quem captura cada print.
- [ ] Revisar a CSP depois de qualquer troca de endpoint.
- [ ] Registrar aqui qualquer mudança de escopo feita depois de 2026-12-04.
