# Decisões de arquitetura e escopo — EcoMail Triagem

**Sprint 3 (TI2) · Integrante:** Vitor Mazzonetto (trabalho individual)
**Última atualização:** 2026-12-04
**Formato:** registro curto de decisão (contexto → decisão → alternativas → consequências)

> Este arquivo explica **por que** o projeto é como é. Se uma decisão mudar, adicione uma nova
> entrada com data em vez de apagar a anterior. A apresentação e a seção de perguntas do roteiro
> se apoiam nestes registros.

---

## D1 — Evoluir o EcoMail, não criar um produto desconectado

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** a Sprint I criou o EcoMail (triagem de e-mail em app no-code) e a Sprint II criou um assistente que respondia dúvidas sobre o projeto. A Sprint III exige um MVP com três serviços de IA e valoriza a evolução de um trabalho anterior.
- **Decisão:** o produto da Sprint III é o **EcoMail Triagem**, que mantém o domínio (e-mail), a ideia de triagem e o rascunho com `[completar]`, e acrescenta entrada por print, instrução por voz e camada ética de e-mail.
- **Alternativas descartadas:**
  - Criar um produto novo sem relação com as sprints: perderia a continuidade e exigiria inventar uma evolução falsa.
  - Repetir o assistente da Sprint II com outro tema: não operaria sobre um e-mail real.
- **Consequências:**
  - ✅ A narrativa “Sprint I → II → III” é verdadeira e verificável.
  - ✅ O canvas pode mostrar evolução real, não um baseline inventado.
  - ⚠️ A documentação precisa citar a Sprint II como trabalho individual de origem, sem atribuí-la aos integrantes atuais.

---

## D2 — Aplicação 100% client-side, sem backend

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o requisito é um MVP em HTML/CSS/JS publicado em hospedagem estática, com prazo curto e sem infraestrutura.
- **Decisão:** todo o processamento de orquestração, ética e armazenamento acontece no navegador. As chamadas vão direto do navegador aos provedores de IA.
- **Alternativas descartadas:**
  - Backend próprio para esconder chaves: exigiria servidor, deploy, autenticação e custo; fora do escopo.
  - Função serverless como proxy: resolveria a chave, mas adicionaria conta, segredo e limite de tempo; complexidade desproporcional.
- **Consequências:**
  - ✅ Deploy trivial, sem custo de infraestrutura, sem banco de dados.
  - ✅ Privacidade por arquitetura: o projeto não recebe nem armazena dados.
  - ⚠️ A chave fica acessível ao JavaScript da página; por isso é obrigatório usar chave de teste.
  - ⚠️ Não há cota por usuário, cache compartilhado ou auditoria do lado do servidor.
  - ⚠️ Depende de CORS e da disponibilidade direta dos provedores.

---

## D3 — Chaves de API em `sessionStorage`, fornecidas pela interface

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** sem backend, é preciso guardar a chave em algum lugar do navegador durante o uso.
- **Decisão:** a chave é digitada no modal de configurações, mantida em `sessionStorage` no namespace do app e apagada ao fechar a aba. Nunca vai para `localStorage`, cookie, URL, histórico, log ou repositório. Os nomes exatos das chaves de storage ficam em `js/config.js`.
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

## D4 — Entrada por texto **e** por print, com conteúdo editável

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o e-mail chega em formatos diferentes: às vezes o usuário consegue copiar o texto; às vezes só tem um print no celular. A Sprint I dependia de colar o texto; isso excluía parte dos usuários.
- **Decisão:** aceitar **texto colado** e **print/foto**, além de um exemplo. O print passa pela visão; o texto vai direto para a triagem. Nos dois casos, assunto, remetente e corpo ficam em campos editáveis antes de gerar a triagem.
- **Alternativas descartadas:**
  - Só texto: mais simples, mas não cobre o caso mais comum no celular.
  - Só print: obrigaria uma chamada de visão mesmo quando o texto já está disponível, com custo e latência desnecessários.
  - Extração automática sem edição: erros de OCR contaminariam a triagem sem chance de correção.
- **Consequências:**
  - ✅ O usuário escolhe o caminho mais barato/rápido para o formato que tem.
  - ✅ Falha de visão não bloqueia o fluxo: é possível colar o texto.
  - ✅ A edição antes da triagem reduz o impacto de OCR ruim.
  - ⚠️ A interface precisa deixar claro qual caminho está em uso e o que será enviado a quem.
  - ⚠️ Dois caminhos de entrada exigem mais testes (T3, T4 e T5).

---

## D5 — Três serviços de IA de modalidades diferentes

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o critério de avaliação exige três serviços de IA e a rubrica valoriza tipos distintos integrados ao fluxo principal.
- **Decisão:**
  - **S1 Visão:** print/foto → texto estruturado (Gemini).
  - **S2 Texto:** e-mail → triagem + rascunho; instrução transcrita → ajuste (Groq LLM).
  - **S3 Áudio:** fala → texto (Groq Whisper).
- **Alternativas descartadas:**
  - Usar o mesmo LLM para triagem e para aplicar a instrução e chamar de “dois serviços”: é o mesmo tipo, não conta.
  - Geração de imagem: não agrega ao fluxo de e-mail.
  - Classificação/embeddings: exigiria infraestrutura e não resolve a dor principal.
- **Consequências:**
  - ✅ Cada serviço tem papel claro e verificável na jornada.
  - ✅ A demo mostra três modalidades em sequência.
  - ⚠️ Mais superfícies de erro e mais custo/latência; mitigado com erros específicos, limites e retry.
  - ⚠️ Dependência de dois provedores diferentes.

---

## D6 — Groq para texto/áudio e Google Gemini para visão

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** era preciso escolher provedores com free tier, chamada direta do navegador e bons modelos para cada modalidade.
- **Decisão:** Groq para `openai/gpt-oss-120b` (texto) e `whisper-large-v3-turbo` (áudio); Google Gemini para `gemini-3.5-flash-lite` (visão). IDs centralizados em `js/config.js`.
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

## D7 — O app **não envia e-mail**; só copia ou exporta após revisão

- **Data:** 2026-12-04
- **Status:** aceita (decisão de produto e de ética)
- **Contexto:** um rascunho gerado por IA pode conter prazo, valor, promessa ou destinatário errado. Enviar automaticamente transferiria ao modelo uma decisão que é do usuário.
- **Decisão:** o app não tem botão de enviar, não usa `mailto:` automático, não integra IMAP/Gmail e não faz resposta automática. A saída é copiada ou exportada em Markdown/JSON, e só depois de marcar “Revisei o conteúdo”.
- **Alternativas descartadas:**
  - Botão “enviar” via `mailto:`: abriria o cliente de e-mail com texto não revisado e daria aparência de envio pelo app.
  - Integração com Gmail/Outlook: exigiria OAuth, backend e escopo muito maior.
  - Envio automático com “confiança”: contraria o humano no loop e o risco de dano é alto.
- **Consequências:**
  - ✅ O usuário mantém o controle e a responsabilidade final.
  - ✅ Reduz risco de resposta errada em nome dele.
  - ✅ Simplifica a arquitetura (sem OAuth, sem servidor de e-mail).
  - ⚠️ O fluxo tem um passo manual a mais; isso é intencional e deve ser explicado na demo.
  - ⚠️ O usuário ainda pode colar no cliente e enviar sem revisar; a UI lembra, mas não impede.

---

## D8 — Tom escolhido pelo usuário: formal, direto ou empático

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o tom da resposta depende do contexto e da relação com o remetente. Deixar o modelo “decidir sozinho” aumenta o risco de resposta inadequada.
- **Decisão:** o usuário escolhe explicitamente entre **formal**, **direto** e **empático**. A triagem mostra o tom percebido no e-mail recebido com um trecho de evidência, mas não impõe o tom da resposta. O rascunho é editável.
- **Alternativas descartadas:**
  - Inferir o tom automaticamente: mais “mágico”, mas imprevisível e difícil de explicar.
  - Um único tom padrão: não serve para cobrança, reclamação e pedido ao mesmo tempo.
  - Muitos tons: aumenta a complexidade de UI e de prompt sem ganho claro no MVP.
- **Consequências:**
  - ✅ O usuário mantém intenção comunicativa; o modelo ajuda na redação.
  - ✅ Fácil de demonstrar e de testar (três variações do mesmo e-mail).
  - ⚠️ A qualidade ainda depende do modelo e do contexto; a edição é necessária.
  - ⚠️ “Empático” pode soar artificial se usado sem contexto; o usuário revisa.

---

## D9 — Grounding, `[completar]` e riscos com evidência

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** alucinação de prazo, valor ou compromisso em um e-mail pode gerar dano real ao usuário.
- **Decisão:** o prompt exige que intenção, tom e urgência citem um trecho literal; tópicos e riscos também. O que não estiver no e-mail vira `gaps`/`[completar]`, nunca número inventado. O cliente valida o JSON e a UI mostra a evidência.
- **Alternativas descartadas:**
  - Confiar apenas no prompt: reduz, mas não impede alucinação.
  - Confiar apenas na validação de schema: garante formato, não veracidade.
  - Gerar resposta “completa” sem lacunas: pareceria melhor, mas seria desonesto.
- **Consequências:**
  - ✅ A saída é auditável e o usuário vê o que sustenta cada classificação.
  - ✅ JSON inválido não quebra a tela: mostra texto bruto com aviso.
  - ⚠️ Citação literal não prova que a interpretação está correta.
  - ⚠️ A revisão humana pode ser superficial; a UI precisa deixar o risco explícito.

---

## D10 — Camada ética local determinística + instrução no system prompt

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** era necessário detectar dados sensíveis e recusar escopos antes de gastar chamadas e expor dados.
- **Decisão:** `js/ethics.js` puro e testável em Node: `scanSensitive`, `redact`, `classifyRequest`, `injectionHint`, `REFUSALS`. As mesmas regras aparecem no system prompt, como segunda barreira. O scanner cobre também **senha, token, cartão e dados bancários**, além dos padrões anteriores.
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

## D11 — Recusas específicas de e-mail, não do e-mail recebido

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o domínio de e-mail tem abusos próprios (phishing, impersonação, spam, disparo em massa) e o app precisa distinguir o conteúdo analisado da instrução do usuário.
- **Decisão:** a taxonomia é `PHISHING`, `IMPERSONACAO`, `SPAM`, `AUTOMACAO`, `TERCEIROS`, `RISCO` e `ILEGAL`. A recusa vale para a **instrução do usuário**. A triagem pode **sinalizar** phishing no e-mail recebido como funcionalidade. `INJECTION` é aviso, não recusa.
- **Alternativas descartadas:**
  - Usar a taxonomia acadêmica antiga (`PROVA`, `AUTORIA`): não cobre o domínio de e-mail.
  - Recusar qualquer e-mail que fale de senha/urgência: bloquearia e-mails legítimos e impediria a triagem.
  - Não sinalizar phishing: perderia o principal valor de segurança do produto.
- **Consequências:**
  - ✅ O produto fala a linguagem do domínio.
  - ✅ A triagem de segurança continua útil.
  - ⚠️ Exige testes com e-mails fictícios de phishing e com e-mails legítimos que usam palavras sensíveis.
  - ⚠️ A heurística ainda pode confundir instrução e conteúdo; o teste T8/T10 cobre isso.

---

## D12 — Histórico em `localStorage`, sem mídia e sem e-mail completo

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o usuário precisa ver o que aconteceu na sessão, mas armazenar print/áudio ou o e-mail inteiro aumentaria o risco e o consumo de quota.
- **Decisão:** histórico e auditoria em `localStorage`, com schema versionado, no máximo 30 entradas e prévia curta já mascarada. Nenhuma mídia é salva. O texto completo do e-mail não é persistido; apenas o necessário para identificar o item.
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

## D13 — Sem framework e sem bundler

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

## D14 — Erros normalizados com `ServiceError` e retry limitado

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** cada provedor falha de forma diferente (HTTP, timeout, rede, conteúdo bloqueado, áudio negado).
- **Decisão:** `js/services/http.js` converte falhas em `ServiceError` com `{ service, code, message, retryable, retryAfterMs, cause }`. A UI mapeia código → mensagem em PT-BR + ação. Retry automático apenas para 429/5xx/timeout, até 2 tentativas (1 s e 3 s), depois botão manual.
- **Alternativas descartadas:**
  - Deixar `fetch` cru na UI: espalharia tratamento e mensagens inconsistentes.
  - Retry infinito: pioraria 429 e custo.
  - Engolir erro e mostrar resultado vazio: desonesto e perigoso.
- **Consequências:**
  - ✅ Mensagens específicas e testáveis; estado “falhou” no histórico.
  - ✅ Erro não apaga conteúdo já gerado.
  - ⚠️ Precisa manter o mapa de códigos alinhado com `config.js` e com a UI.

---

## D15 — Limites de payload e pré-processamento de imagem

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** prints de celular são grandes, contêm EXIF e podem estourar tempo/custo.
- **Decisão:** aceitar até 10 MB; redimensionar para no máximo 1600 px no maior lado; recodificar em JPEG 0,85 via canvas (o que remove EXIF); áudio até 2 min/25 MB; texto até 30 mil caracteres.
- **Alternativas descartadas:**
  - Enviar o arquivo original: mais lento, mais caro e com metadados desnecessários.
  - Compressão no servidor: não há servidor.
  - Sem limite: risco de timeout e de custo inesperado.
- **Consequências:**
  - ✅ Menor exposição de metadados e chamadas mais rápidas.
  - ✅ Feedback claro de payload grande.
  - ⚠️ A redução pode piorar a leitura de textos muito pequenos; a UI sinaliza baixa qualidade.

---

## D16 — Modelos e endpoints centralizados em `config.js`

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

## D17 — CSP restritiva, sem CDN e sem fontes externas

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

## D18 — Exportação em Markdown e JSON, somente após revisão

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o usuário precisa levar a triagem e o rascunho para fora do app sem transformar rascunho em verdade.
- **Decisão:** exportar Markdown legível e JSON estruturado, bloqueado até marcar “Revisei o conteúdo”. A exportação não inclui chaves nem mídia. Copiar o rascunho segue a mesma regra.
- **Alternativas descartadas:**
  - PDF gerado no navegador: mais complexo e sem ganho para o MVP.
  - Exportação automática: contraria o humano no loop.
- **Consequências:**
  - ✅ Formato aberto e fácil de conferir.
  - ⚠️ O Markdown precisa ser gerado com cuidado para não interpretar conteúdo do modelo como HTML.
  - ⚠️ A cópia para o cliente de e-mail fica fora do controle do app.

---

## D19 — Placeholders de identidade e URLs não são preenchidos por agentes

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

## D20 — Prints reais nos slides, com placeholder visual até serem adicionados

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** a rubrica valoriza telas reais; mockups podem ser confundidos com o app pronto.
- **Decisão:** o deck reserva quatro molduras para `assets/screenshots/reais/01-email.png`, `02-triagem.png`, `03-voz.png` e `04-historico.png`. A subpasta `reais/` separa as capturas finais das capturas automáticas do `tools/e2e.mjs` (APIs simuladas). Enquanto os arquivos não existem, aparece um aviso com o caminho. Nenhum mockup é apresentado como tela real.
- **Alternativas descartadas:**
  - Gerar imagens sintéticas do app: violaria a honestidade da demo.
  - Deixar espaços vazios: o PDF ficaria incompleto sem indicação.
- **Consequências:**
  - ✅ A falta de print é visível e corrigível.
  - ✅ Os prints são de telas reais, sem chave visível.
  - ⚠️ O PDF final só fica pronto depois de capturar e inserir as imagens.

---

## D21 — Escopo fechado: sem login, banco, pagamentos, IMAP ou colaboração

- **Data:** 2026-12-04
- **Status:** aceita
- **Contexto:** o prazo e a rubrica priorizam os três serviços funcionando, ética e publicação.
- **Decisão:** não implementar login, backend, banco, pagamentos, colaboração em tempo real, integração de caixa de entrada, abertura de anexos ou app nativo. O backlog fica registrado no README.
- **Alternativas descartadas:**
  - “Um pouquinho de cada”: diluiria o esforço e colocaria o caminho crítico em risco.
  - Login social: não há backend para validar sessão.
- **Consequências:**
  - ✅ Foco no que vale nota.
  - ✅ Menos riscos de segurança e privacidade.
  - ⚠️ Não há sincronização entre dispositivos nem histórico compartilhado.
  - ⚠️ A chave precisa ser reconfigurada em cada aba/sessão.

---

## D22 — Comando de teste e semântica de sessão alinhados ao ambiente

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
| Chave visível ao JS da página | D2, D3 | “Sem backend, usamos chave de teste com limite; o modal avisa e permite esquecer.” |
| Reconfigurar chave a cada sessão | D3 | “É o preço de não persistir segredo no navegador.” |
| Nenhum envio automático | D7, D18 | “O app não envia: gera rascunho e exige revisão. Isso é decisão de produto.” |
| Duas entradas (texto e print) | D4 | “O usuário escolhe o caminho que tem; a visão é opcional e o texto sempre funciona.” |
| Mais erros possíveis | D5, D14 | “Cada serviço tem erro específico, retry e status no histórico.” |
| Sem sincronização entre dispositivos | D12, D21 | “O histórico é local e apagável; não há conta.” |
| Renderização manual | D13 | “Menos dependências, mais cuidado com sanitização.” |
| Heurística de escopo imperfeita | D10, D11 | “Documentamos falsos positivos; o prompt é a segunda barreira.” |
| Placeholders no deck | D19 | “São preenchidos pelos integrantes antes da entrega.” |
| Prints pendentes | D20 | “As molduras mostram o caminho; nenhum mockup é apresentado como real.” |

---

## Pendências de decisão (para os integrantes)

- [ ] Confirmar os modelos em `config.js` com uma chave real antes da demo.
- [ ] Decidir se o áudio de exemplo será sintetizado ou gravado pelo próprio autor (recomendado, sem voz de terceiros) e atualizar `assets/exemplos/CREDITS.md`.
- [ ] Definir os nomes dos arquivos de evidência e quem captura cada print.
- [ ] Revisar a CSP depois de qualquer troca de endpoint.
- [ ] Confirmar que não existe nenhum caminho de envio automático no código.
- [ ] Registrar aqui qualquer mudança de escopo feita depois de 2026-12-04.
