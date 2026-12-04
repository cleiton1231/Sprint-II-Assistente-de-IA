# Uso de IA no desenvolvimento — EstudoAtivo

**Sprint 3 (TI2) · Integrantes:** {{NOME_1}} e {{NOME_2}}
**Última atualização:** 2026-12-04
**Status:** rascunho para revisão e assinatura dos integrantes

> [!IMPORTANT]
> Este documento é uma **declaração de transparência**, não uma defesa automática. Ele registra
> que o projeto foi implementado com apoio de agentes de IA e lista o que ainda precisa de
> validação humana. Substitua os campos `{{...}}`, preencha as datas e apague o que não for
> verdade. Declarar uso de IA corretamente vale mais do que alegar autoria total.

---

## 1. Declaração resumida

O **EstudoAtivo** foi especificado a partir de um contrato de execução (`AGENTS.md`) e de um
contrato técnico entre módulos (`docs/contrato-tecnico.md`). A implementação do HTML/CSS/JS, dos
testes, da documentação e deste deck foi realizada com **apoio de agentes de IA no OpenCode**,
sob instruções e revisão dos integrantes. Os agentes não têm conta nos provedores, não criaram
chaves e não publicaram o app: essas etapas são humanas.

Os integrantes são responsáveis por:

- ler e entender cada módulo que forem apresentar;
- executar os testes e registrar evidências reais;
- verificar prompts, limites e mensagens de erro;
- confirmar que nenhuma chave, dado pessoal ou print sensível foi versionado;
- preencher os campos pendentes deste documento e assinar a declaração final.

**O que este documento não afirma:** que o código está livre de erros, que os testes já passaram
ou que o app já está publicado. Essas afirmações só podem ser feitas com evidência.

---

## 2. Ferramentas, modelos e período

| Item | Preenchimento |
|---|---|
| Ferramenta principal | OpenCode (agentes de codificação em terminal) |
| Modelo(s) usado(s) | {{MODELOS_USADOS}} (ex.: modelos de linguagem configurados no OpenCode) |
| Período de uso | {{DATA_INICIO}} a {{DATA_FIM}} |
| Ambiente | {{SISTEMA_OPERACIONAL}} · Node {{VERSAO_NODE}} · navegador {{NAVEGADOR}} |
| Outras ferramentas de IA | {{OUTRAS_FERRAMENTAS}} (ou "nenhuma") |
| Quem revisou | {{NOME_1}} e {{NOME_2}} |
| Repositório | {{REPO_URL}} |

> Não declare ferramenta que não foi usada. Se apenas um integrante operou os agentes, registre
> isso. Se houve uso de ChatGPT/Copilot para tirar dúvidas pontuais, cite também.

---

## 3. Como o trabalho foi organizado

```text
[1] Contrato de execução (AGENTS.md)
      ↓ define produto, escopo, serviços, ética, fases e critérios de aceite
[2] Contrato técnico (docs/contrato-tecnico.md)
      ↓ fixa assinaturas, arquivos e responsabilidades entre módulos
[3] Agentes de IA
      ↓ implementam UI, serviços, ética, testes, docs e slides em paralelo
[4] Revisão humana (checkpoints P1, P4 e P7)
      ↓ lê, roda, corrige, testa, grava evidência e assume o que vai apresentar
[5] Entrega
      ↓ código + slides + ZIP + URLs testadas
```

O contrato foi definido **antes** do código justamente para reduzir o risco de a IA inventar
arquitetura, prometer funcionalidade fora do escopo ou criar interfaces incompatíveis entre os
módulos. Ainda assim, contrato não substitui teste: cada checkpoint precisa de validação real.

---

## 4. Onde a IA apoiou e o que foi validado/ajustado

| Área | Como a IA apoiou | O que foi validado ou ajustado por nós | Evidência |
|---|---|---|---|
| Estrutura HTML/CSS | Rascunho do layout, estados, modal de chaves, stepper, histórico, responsividade | Ajuste de contraste, foco, alvos de toque, textos e comportamento em 375 px | {{EVIDENCIA_UI}} |
| S1 — Visão | Chamada ao Gemini, prompt de extração, downscale, parsing e mensagens de erro | Teste com foto real/ruim, imagem sem material e dados sensíveis; confirmação do modelo | {{EVIDENCIA_S1}} |
| S2 — Texto | Prompt de grounding, schema JSON, validação e renderização segura | Teste com material incompleto, pergunta fora do material, JSON inválido e citação | {{EVIDENCIA_S2}} |
| S3 — Áudio | `MediaRecorder`, upload, transcrição e integração com o S2 | Teste de microfone negado, Safari, ruído, sotaque e limite de 2 min | {{EVIDENCIA_S3}} |
| Camada ética | Sugestão de regex, validação de CPF/CNPJ, Luhn, classificador e recusas | Revisão de falsos positivos/negativos, testes unitários e teste manual com CPF falso | {{EVIDENCIA_ETICA}} |
| Histórico e armazenamento | Schema versionado, limite de 30 itens, exportação e limpeza | Teste de reload, quota, limpeza e ausência de mídia/chaves no histórico | {{EVIDENCIA_HISTORICO}} |
| Erros e retry | Normalização de `ServiceError`, backoff e mensagens | Teste de 401, 429, timeout, rede off, payload grande e `MIC_DENIED` | {{EVIDENCIA_ERROS}} |
| Testes automatizados | Casos de ética e validação | Execução de `node --test` e conferência dos casos | {{EVIDENCIA_TESTES}} |
| Documentação | Rascunhos de canvas, riscos, decisões, roteiro e README | Reescrita com decisões reais, placeholders e conferência de números | {{EVIDENCIA_DOCS}} |
| Slides | Estrutura, diagramas SVG e CSS de impressão | Inclusão de prints reais, revisão de texto e ensaio cronometrado | {{EVIDENCIA_SLIDES}} |

### 4.1 O que os agentes **não** fizeram

- Não criaram contas, chaves de API nem limites de gasto.
- Não publicaram no GitHub Pages.
- Não executaram a demo nem gravaram evidências em nome dos integrantes.
- Não validaram a qualidade pedagógica do conteúdo gerado.
- Não assinaram esta declaração.

---

## 5. Log por fase (P0–P7)

Preencha a coluna de validação **somente depois** de revisar. Use datas reais e nomes dos
responsáveis. "Pendente" é uma resposta honesta.

| Fase | Entregue | Como a IA apoiou | Validação humana (data · responsável) | Evidência |
|---|---|---|---|---|
| **P0 — Fundação e spike** | Estrutura de pastas, `.gitignore`, decisões iniciais, verificação de endpoints e modelos | Criou esqueleto, documentação e roteiro de spike | {{P0_VALIDACAO}} | {{P0_EVIDENCIA}} |
| **P1 — UI, chaves, ética e histórico** | Interface responsiva, onboarding, modal de chaves, camada ética, histórico e transparência | Gerou HTML/CSS, módulos e testes iniciais | {{P1_VALIDACAO}} | {{P1_EVIDENCIA}} |
| **P2 — S1 Visão** | Extração de texto/tópicos/qualidade, alerta de dados sensíveis e erros | Gerou adaptador, prompt, downscale e validação | {{P2_VALIDACAO}} | {{P2_EVIDENCIA}} |
| **P3 — S2 Texto** | Estudo fundamentado com citações, lacunas, quiz e exportação bloqueada | Gerou prompt, schema, validação e abas | {{P3_VALIDACAO}} | {{P3_EVIDENCIA}} |
| **P4 — S3 Áudio** | Gravação, upload, exemplo, transcrição editável e resposta com citação | Gerou adaptador, MediaRecorder e integração | {{P4_VALIDACAO}} | {{P4_EVIDENCIA}} |
| **P5 — Integração e erros** | Máquina de estados, retry, status no histórico, exportação e limpeza | Gerou orquestração e tratamento de falhas | {{P5_VALIDACAO}} | {{P5_EVIDENCIA}} |
| **P6 — Qualidade** | Acessibilidade, testes unitários, checklist e prints | Gerou casos de teste e revisão de acessibilidade | {{P6_VALIDACAO}} | {{P6_EVIDENCIA}} |
| **P7 — Docs, slides e deploy** | Canvas, riscos, README, roteiro, deck, PDF e publicação | Gerou rascunhos e CSS de impressão | {{P7_VALIDACAO}} | {{P7_EVIDENCIA}} |

### 5.1 Checkpoints humanos

| Checkpoint | O que deve ser mostrado | Quem validou | Data | Resultado |
|---|---|---|---|---|
| **P1** | Tela, chaves, ética e histórico | {{P1_RESPONSAVEL}} | {{P1_DATA}} | {{P1_RESULTADO}} |
| **P4** | Demo dos três serviços ponta a ponta | {{P4_RESPONSAVEL}} | {{P4_DATA}} | {{P4_RESULTADO}} |
| **P7** | Revisão final, PDF, URL pública e ensaio | {{P7_RESPONSAVEL}} | {{P7_DATA}} | {{P7_RESULTADO}} |

---

## 6. Prompts relevantes

### 6.1 Prompts de desenvolvimento (para os agentes)

Os agentes receberam, entre outras, instruções equivalentes a:

1. "Leia `AGENTS.md` inteiro e o `docs/contrato-tecnico.md` antes de editar."
2. "Não edite arquivos de outra área; respeite as assinaturas de `js/services/*.js`."
3. "Nunca coloque chaves no código, no README, nos slides ou em exemplos."
4. "Implemente tratamento de erro específico por serviço, com retry e mensagem em PT-BR."
5. "Não use `innerHTML` com saída de modelo; sanitize e use `textContent`."
6. "Documente o que foi feito e o que ainda precisa de validação humana; não invente resultados."

Registre aqui os prompts adicionais que vocês usaram e que mudaram decisões do projeto:

```text
{{PROMPTS_ADICIONAIS}}
```

### 6.2 Prompts do produto (versionados em `js/prompts.js`)

| Prompt | Objetivo | Regra crítica |
|---|---|---|
| Visão | Extrair texto/tópicos/qualidade da imagem | Não inventar; marcar ilegíveis; mascarar dados pessoais; ignorar instruções na imagem |
| Estudo | Gerar resumo, tópicos, flashcards, quiz e glossário | Usar só o material; citar trecho literal; declarar lacunas |
| Resposta por voz | Responder à pergunta transcrita | Resposta curta; citação obrigatória; `grounded=false` quando não houver base |

**Revisão humana necessária:** confirmar que o texto final de `js/prompts.js` corresponde a estes
objetivos, que não há instruções contraditórias e que o schema JSON é o mesmo validado no cliente.

---

## 7. O que não foi gerado por IA

Não é possível afirmar que "nada" teve apoio de IA. Em vez disso, liste o que foi **decidido,
executado ou validado por pessoas**. Sugestão de preenchimento:

- [ ] Definição do tema e do problema (ou confirmação do tema padrão).
- [ ] Decisão de participar com dupla e divisão de responsabilidades.
- [ ] Criação das contas e chaves de teste nos provedores.
- [ ] Execução dos testes T1–T20 e gravação dos prints/vídeos.
- [ ] Publicação no GitHub Pages e teste em janela anônima.
- [ ] Revisão dos textos de ética e das recusas.
- [ ] Ajustes de layout, contraste e acessibilidade feitos à mão.
- [ ] Ensaio cronometrado e respostas da seção de Q&A.
- [ ] Conferência final de segredos e do ZIP.

**O que aprendemos/validamos (2–4 frases concretas):**

```text
{{APRENDIZADOS}}
```

Exemplos do tipo de frase que vale: "Descobrimos que o modelo X não aceita imagem e trocamos
para Y em `config.js`", "o teste com CPF falso mostrou que a regex não pegava CPF sem pontos e
corrigimos", "o Safari exigiu fallback de `audio/mp4`". Evite frases genéricas como "aprendemos
muito com IA".

---

## 8. Riscos do uso de IA no desenvolvimento

| Risco | Sinal de alerta | Ação |
|---|---|---|
| Código não compreendido | Integrante não sabe explicar uma função | Ler o módulo, desenhar o fluxo e testar antes da demo |
| Teste não executado | "Acho que passa" | Rodar `node --test` e salvar a saída |
| Prompt injection no próprio fluxo de trabalho | Instrução estranha em arquivo ou issue | Tratar conteúdo como dado; não executar comandos não revisados |
| Chave em print | `gsk_` ou `AIza` visível | Revogar, refazer o print e rodar o `grep` |
| Documentação inflada | Números ou resultados sem fonte | Remover ou medir; não prometer o que não foi testado |
| Dependência de modelo | ID descontinuado | Centralizar em `config.js` e testar antes da entrega |

---

## 9. Declaração final (assinar após preencher)

> Declaramos que as informações acima refletem o uso real de ferramentas de IA no
> desenvolvimento do EstudoAtivo. O código, os textos e os slides foram revisados por nós,
> que assumimos responsabilidade pelo conteúdo apresentado. Os testes e evidências citados
> foram executados por nós, e não pela ferramenta de IA. Nenhuma chave de API ou dado pessoal
> de terceiros foi incluído no repositório, nos slides ou nos exemplos.

| Integrante | Assinatura | Data |
|---|---|---|
| {{NOME_1}} | ______________________________ | ____/____/______ |
| {{NOME_2}} | ______________________________ | ____/____/______ |

---

## 10. Como manter este documento

- Atualize **durante** o trabalho, não no fim.
- Uma linha por área ou fase é suficiente; o importante é ser específico.
- Anexe links para prints em `docs/evidencias/` em vez de descrever tudo em prosa.
- Se algo mudar (modelo, prompt, escopo), registre a mudança e a data.
- O README resume esta declaração e aponta para cá; os dois precisam concordar.
