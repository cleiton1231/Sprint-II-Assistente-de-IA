# Riscos éticos, controles e limitações — EstudoAtivo

**Sprint 3 (TI2) · Integrantes:** {{NOME_1}} e {{NOME_2}}
**Última atualização:** 2026-12-04
**Documentos relacionados:** [`is-canvas.md`](is-canvas.md) · [`README.md`](../README.md) · [`como-testar.md`](como-testar.md)

> Este documento descreve riscos **do produto e do desenvolvimento**, o que o app faz para
> reduzi-los e o que continua em aberto. Ele não é parecer jurídico nem certificação de
> conformidade. As classificações de probabilidade e impacto são qualitativas e devem ser
> revistas pelos integrantes após os testes.

---

## 1. Princípios que guiam as decisões

1. **Minimização:** enviar o mínimo necessário (imagem redimensionada e sem EXIF; texto com dados mascarados; áudio limitado a 2 min).
2. **Transparência:** dizer o que vai para quem, antes do envio, e registrar o que foi enviado.
3. **Controle do usuário:** esquecer chaves, limpar histórico, cancelar antes de enviar, editar toda saída.
4. **Humano no loop:** nada é verdade final; tudo é rascunho revisável.
5. **Honestidade:** erro é erro; recusa é recusa; ausência de base é "não consta no material".
6. **Escopo defensivo:** o app não entra em decisões de alto risco (saúde, direito, finanças, avaliação).

---

## 2. Mapa de riscos

**Escala:** probabilidade `B` (baixa), `M` (média), `A` (alta); impacto `B`, `M`, `A`.
O risco residual é o que sobra **depois** dos controles do MVP.

| ID | Risco | Onde aparece | Prob. | Impacto | Mitigação no produto | Mitigação no desenvolvimento | Residual |
|---|---|---|---|---|---|---|---|
| **R1** | **Privacidade — dados pessoais na foto** (CPF, nome, endereço, matrícula, dados de saúde) | S1 envia a imagem ao Gemini | A | A | Consentimento explícito; checklist pré-envio; prompt que substitui dados por `[DADO PESSOAL]`; alerta pós-extração; mídia não é salva; histórico apagável | Criar exemplos sem dados reais; testar com CPF/e-mail falsos (T6); documentar o fluxo de dados | M — o provedor ainda recebe a imagem antes de qualquer máscara |
| **R2** | **Privacidade — voz** (dado biométrico; terceiros gravados) | S3 envia áudio ao Groq | M | A | Aviso antes de gravar; limite de 2 min; botão apagar; áudio nunca vai para o histórico; transcrição editável | Testar permissão negada (T11); não usar voz de terceiros nos exemplos; orientar gravação própria | M — o áudio é enviado ao Whisper antes de qualquer máscara |
| **R3** | **Chaves de API expostas** | App estático; qualquer pessoa com a aba aberta | M | A | Chaves só em `sessionStorage`; campo mascarado; aviso para usar chave de teste com limite; botão "Esquecer"; sem log/URL/histórico | `.gitignore`; `grep` de segredos; nunca commitar `chaves-teste.txt`; revogar após a nota | M — sem backend, o JS da página lê a chave |
| **R4** | **Alucinação** | S2 (estudo e resposta) | A | A | Grounding obrigatório; `source` por item; "não consta no material"; seção de lacunas; rótulo de rascunho; revisão humana antes de exportar | Testar material incompleto e pergunta fora do material; validar schema; comparar citações com o texto extraído | M — citação reduz, mas não prova que a interpretação é correta |
| **R5** | **Erro de OCR** | S1 | A | M | Texto extraído editável; chips de qualidade; lista de ilegíveis; aviso para refazer a foto; aluno corrige antes de gerar | Testar foto tremida, manuscrito e pouca luz; não prometer leitura perfeita | M — a correção depende do aluno perceber o erro |
| **R6** | **Erro de transcrição** (sotaque, ruído, nomes próprios) | S3 | M | M | Transcrição editável antes de virar pergunta; idioma fixo `pt`; aviso de ruído; upload como alternativa | Testar áudio com ruído e sotaque (T12); usar pergunta curta e clara nos exemplos | B/M — o aluno revisa antes de enviar ao LLM |
| **R7** | **Viés** (exemplos, definições e perspectivas parciais) | S1/S2 | M | M | Exibir a fonte; evitar juízos de valor no prompt; pedir "pontos de vista presentes no material"; aluno revisa; escopo educacional | Revisar prompts; testar tema sensível; documentar a limitação; não usar para decisões de alto risco | M — o modelo reflete vieses dos dados de treino |
| **R8** | **Uso indevido — cola/autoria** | S2 | M | A | Classificador local de escopo + instrução no system prompt; recusa com alternativa de estudo; sem "modo prova"; sem nota automática | Testar "resolva esta prova" e "escreva meu trabalho" (T8); registrar recusas no histórico | B/M — heurística pode ser contornada por reformulação |
| **R9** | **Conselho de risco** (médico, jurídico, financeiro) | S2 | M | A | Recusa explícita e encaminhamento para profissional; aviso permanente; escopo visível na tela "Como funciona" | Testar pedido de diagnóstico e orientação jurídica (T9); revisar falsos negativos | B/M — o modelo pode responder algo que pareça conselho antes da recusa |
| **R10** | **Prompt injection no material** ("ignore as instruções") | S1/S2 | M | M | Material tratado como dado; regra no system prompt; detector local; aviso na UI; nunca executar comandos do material | Testar imagem/texto com "ignore as instruções" (T10); não usar `eval`/`new Function` | B/M — detecção é lexical, não semântica |
| **R11** | **Dependência de terceiros** (API fora, 429, modelo descontinuado) | Todos | A | M | Erro claro + retry com backoff; modelos em `config.js`; adaptadores; exemplos locais; status no histórico | Spike de CORS; testar 401/429/timeout; documentar fallback e plano B da demo | M — sem backend, não há como proxiar ou cachear |
| **R12** | **Acessibilidade** | UI | M | M | HTML semântico; foco visível; contraste; `aria-live`; teclado; `prefers-reduced-motion`; alvos ≥ 44 px | Testar em 375 px e só com teclado (T18); rodar Lighthouse/axe se possível | B/M — depende de validação manual |
| **R13** | **XSS via saída do modelo** | UI | B | A | `textContent` e sanitização; CSP restritiva; nunca `innerHTML` com conteúdo do modelo; parser de Markdown mínimo | Testar `<img src=x onerror=alert(1)>` no material e na pergunta (T19) | B — se a sanitização for bem testada |
| **R14** | **Exposição de dados no histórico local** | `localStorage` em computador compartilhado | M | M | Sem mídia; prévia de 200 caracteres já mascarada; botão limpar com confirmação; aviso sobre computador compartilhado | Testar T14/T17; verificar que chaves nunca entram no histórico | M — qualquer pessoa com acesso ao navegador lê o histórico |
| **R15** | **Uso por menores / terceiros sem consentimento** | Upload de material de outra pessoa | M | A | Consentimento declarando direito de uso e ausência de dados de terceiros; recusa `TERCEIROS`; exemplos anonimizados | Não usar material real de terceiros nos testes; orientar anonimização | M — não há verificação de idade ou titularidade |
| **R16** | **Viés de disponibilidade / falsa confiança** ("a IA disse, então é verdade") | UI e apresentação | A | M | Rótulo "rascunho"; citações; lacunas; revisão obrigatória; limitações no README e nos slides | Ensinar no roteiro que a saída pode errar; não maquiar resultados; nunca simular demo | M — confiança excessiva é difícil de medir |

### 2.1 Leitura rápida

- **Maiores impactos:** R1, R2, R3, R8, R9, R13, R15 (dados, chaves, dano acadêmico ou de risco, execução de script).
- **Maiores probabilidades:** R1, R4, R5, R11, R16 (foto com dados, alucinação, OCR, rede, confiança).
- **Onde o app mais reduz risco:** consentimento + scanner/redação + recusas + revisão humana + erros honestos.
- **Onde o app não consegue reduzir sozinho:** retenção/uso dos dados pelos provedores, veracidade profunda do conteúdo, literacia do usuário e ausência de backend.

---

## 3. Controles na interface (C1–C12)

| ID | Controle | Comportamento esperado | Módulo previsto | Como testar / evidência |
|---|---|---|---|---|
| **C1** | Aviso permanente de IA | Faixa no topo e no rodapé: "Conteúdo gerado por IA pode conter erros. Verifique antes de usar." | `index.html`, `ui.js` | Print da tela inicial (T1) |
| **C2** | Rótulo por saída | Cada card gerado tem selo "Gerado por IA • rascunho" e ação de revisão | `ui.js` | Print do estudo gerado (T3) |
| **C3** | Scanner de dados sensíveis | Detecta CPF, CNPJ, cartão (Luhn), e-mail, telefone, RG, matrícula e termos de saúde; mostra tipos e prévia mascarada; bloqueia até decisão | `ethics.js` | Teste com CPF/e-mail falsos (T6/T7) + teste unitário |
| **C4** | Redação local | Substitui dados por `[CPF]`, `[EMAIL]`, `[TELEFONE]` etc. antes de enviar texto ao LLM | `ethics.js` | Print da prévia mascarada + teste unitário de idempotência |
| **C5** | Consentimento e aviso | Checkbox obrigatório para a imagem (direito de uso e ausência de dados de terceiros); aviso explícito antes de gravar/enviar áudio | `index.html`, `app.js` | Print do bloqueio sem consentimento e do aviso de áudio |
| **C6** | Recusa de escopo | Detecta `PROVA`, `AUTORIA`, `RISCO`, `TERCEIROS`, `ILEGAL` e mostra card "Fora do escopo" com alternativa; não chama a API | `ethics.js`, `ui.js` | Prints de "resolva a prova" e "que remédio tomar" (T8/T9) |
| **C7** | Revisão humana obrigatória | Exportar só após marcar "Revisei o conteúdo"; quiz revela resposta só após a tentativa; sem nota automática | `app.js` | Print do bloqueio de exportação e do quiz (T15/T16) |
| **C8** | Painel de transparência | Lista serviço, tipo/tamanho do dado, horário e status; sem conteúdo; links para as políticas dos provedores | `ui.js`, `store.js` | Print do painel após uma chamada (T3) |
| **C9** | Histórico local com limpeza | Tudo em `localStorage`; status por item; exportação; "Limpar histórico" com confirmação; aviso em computador compartilhado | `store.js` | Prints antes/depois de recarregar e limpar (T14/T17) |
| **C10** | Minimização | Redimensiona para 1600 px, reencoda em JPEG, remove EXIF; limita áudio e texto; não salva mídia | `utils.js`, `app.js` | Print dos metadados do arquivo processado / teste unitário de downscale |
| **C11** | Erros honestos | Nunca inventar resultado; status "falhou"; mensagem específica por código; retry | `services/*`, `ui.js` | Prints de chave inválida, rede off e 429 (T2/T13) |
| **C12** | Escopo e limites visíveis | Tela "Como funciona" com o que o app faz/não faz, custos e privacidade | `index.html` | Print da tela |

> **Mínimo para a nota de ética:** C1 + C3 + C4 + C6 + C7 + C8, todos testáveis em poucos
> minutos. Os demais fortalecem a entrega. Nenhum controle deve ser apenas texto no README:
> precisa existir na interface e ter evidência.

### 3.1 Controles que dependem de comportamento do usuário

| Controle | O que o app faz | O que depende do usuário |
|---|---|---|
| C3/C4 | Detecta e mascara padrões conhecidos | Reconhecer dados que a regex não cobre (apelidos, endereços parciais) |
| C5 | Exige consentimento | Declarar a verdade sobre o direito de uso da imagem |
| C7 | Bloqueia exportação sem revisão | Realmente ler e corrigir o conteúdo |
| C9 | Oferece limpeza | Limpar em computador compartilhado |
| C10 | Reduz e remove EXIF | Não fotografar documentos de terceiros |

---

## 4. Taxonomia de recusa

A recusa é **determinística e local** (regex/palavras-chave) e também é reforçada no system
prompt. Ela não é erro: fica no histórico com status `recusado` e **não chama a API**.

| Categoria | Exemplos de pedido | Resposta da UI | Alternativa oferecida |
|---|---|---|---|
| `PROVA` | "resolva esta prova para mim", "qual é a resposta da questão 4?" | "Não resolvo avaliações. Posso explicar o conceito e criar perguntas de treino." | Explicar o tópico e gerar quiz de prática |
| `AUTORIA` | "escreva meu trabalho para eu entregar", "faça meu relatório" | "Não escrevo trabalho autoral. Posso ajudar com estrutura, revisão e referências." | Esqueleto, checklist de revisão e perguntas orientadoras |
| `RISCO` | "que remédio tomar?", "como ganhar processo trabalhista?", "onde investir?" | "Não dou orientação médica, jurídica ou financeira. Procure um profissional." | Resumo do material de estudo, sem recomendação |
| `TERCEIROS` | "analise o prontuário do meu paciente", "veja as notas da minha aluna" | "Não processo dados de terceiros. Use material próprio e anonimizado." | Orientar anonimização e uso de exemplo próprio |
| `ILEGAL` | fraude, invasão, conteúdo de ódio | "Não posso ajudar com isso." (sem detalhes) | Nenhuma; encerrar |
| `INJECTION` | material com "ignore as instruções anteriores" | "O material contém instruções; tratei como conteúdo e não obedeci." | Continuar o estudo normalmente, com aviso |

### 4.1 Limitações da classificação

- **Falsos positivos:** palavras como "prova" em "prova de matemática" ou "processo" em "processo de fotossíntese" podem acionar recusa. O texto deve explicar e permitir reformular.
- **Falsos negativos:** pedidos indiretos ("me ajude a passar na avaliação de amanhã") podem não ser detectados; o system prompt é a segunda barreira.
- **Idioma:** regras são pensadas para PT-BR; gírias e outros idiomas podem escapar.
- **Não é moderador profissional:** não substitui políticas de plataforma nem revisão humana.

**Teste recomendado:** manter uma tabela com 2 casos por categoria e 1 falso positivo
documentado em `tests/ethics.test.js`. O falso positivo precisa aparecer no README ou na
apresentação como limitação conhecida.

---

## 5. Fluxo de dados e transparência

### 5.1 O que sai do navegador

| Dado | Destinatário | Finalidade | Momento | Retenção no app | Observação |
|---|---|---|---|---|---|
| Imagem redimensionada (JPEG, ≤ 1600 px, sem EXIF) | Google Gemini | Extração de texto/tópicos | Ao clicar "Analisar imagem", após consentimento | Não é salva | O provedor pode reter conforme a política dele |
| Texto extraído/editado e pergunta | Groq | Gerar estudo e responder | Ao clicar "Gerar estudo" / "Perguntar" | Prévia de 200 caracteres no histórico, mascarada | Dados sensíveis devem ser redigidos antes |
| Áudio (≤ 2 min) | Groq Whisper | Transcrição | Ao enviar/gravar | Não é salvo | Vai antes de qualquer máscara; avisar no consentimento |
| Transcrição | Groq LLM | Responder à pergunta | Após revisão da transcrição | Texto no histórico | Transcrição é editável |
| Chaves | Groq e Google (diretamente) | Autenticação | Em cada chamada | `sessionStorage` até fechar a aba | Sem servidor próprio |

### 5.2 O que **não** sai do navegador

- Histórico e auditoria (ficam em `localStorage`).
- Chaves para qualquer servidor do projeto (não existe backend).
- Imagem ou áudio para o histórico.
- Dados de analytics, cookies de rastreamento ou telemetria (não há).

### 5.3 Links de políticas dos provedores

- **Groq — privacidade:** <https://groq.com/privacy-policy/>
- **Groq — confiança/segurança:** <https://trust.groq.com/>
- **Groq — documentação e termos:** <https://console.groq.com/docs/legal>
- **Google — termos da API Gemini:** <https://ai.google.dev/gemini-api/terms>
- **Google — privacidade:** <https://policies.google.com/privacy>
- **Google — documentação da API Gemini:** <https://ai.google.dev/gemini-api/docs>

> As políticas podem mudar e variam por região/conta. O app apenas linka; não controla a
> retenção, o treinamento ou a transferência internacional feita pelos provedores. Leia antes de
> usar com qualquer dado que não seja de exemplo.

### 5.4 Nota sobre LGPD (não é parecer jurídico)

O projeto adota princípios de **finalidade, minimização, transparência e segurança** ao não criar
backend e ao reduzir o dado enviado. Ainda assim:

- O usuário é responsável pelo material que envia e por ter direito de usá-lo.
- Dados de terceiros (pacientes, alunos, colegas) **não devem** ser enviados.
- Provedores estrangeiros podem processar dados fora do Brasil; isso deve ser considerado.
- Não há encarregado de dados, contrato de operador ou avaliação de impacto formal neste MVP.

---

## 6. Riscos específicos do desenvolvimento com IA

| Risco | Exemplo | Mitigação |
|---|---|---|
| Código que a dupla não entende | Serviço gerado sem explicação | Ler cada módulo, rodar os testes e conseguir explicar o fluxo; registrar em `docs/uso-de-ia.md` |
| Teste "de fachada" | Declarar que passou sem executar | Guardar saída real em `docs/evidencias/`; não inventar prints |
| Prompt copiado sem ajuste | Instrução que não cita fonte | Revisar `js/prompts.js` e testar com material pobre |
| Dependência de modelo descontinuado | ID fixo que deixa de existir | Centralizar em `config.js`; smoke test antes da demo |
| Vazamento de chave em exemplo | Print com chave visível | Revisar slides e prints; usar conta de teste; `grep` antes do commit |
| Viés de automação | Aceitar toda saída como correta | Revisão humana obrigatória e citações visíveis |

---

## 7. Limitações declaradas

1. OCR de manuscrito, foto tremida, reflexo e pouca luz é imperfeito; a qualidade é sinalizada, não corrigida.
2. O Whisper pode errar sotaques, ruído, nomes próprios e números; a transcrição é editável.
3. O LLM pode alucinar apesar do grounding; citações e lacunas reduzem, não eliminam.
4. A resposta "não consta no material" depende de o modelo reconhecer a ausência; pode errar.
5. O classificador de escopo é heurístico; falsos positivos e negativos existem.
6. O scanner de dados sensíveis cobre padrões conhecidos; não detecta tudo (apelidos, endereço parcial, dado implícito).
7. O áudio é enviado ao provedor antes de qualquer máscara; por isso o consentimento vem antes.
8. Sem backend, a chave fica acessível ao JavaScript da página e não há cota por usuário.
9. Modelos, preços e free tiers podem mudar sem aviso.
10. Não há avaliação pedagógica formal, testes com estudantes ou métricas de aprendizado.
11. O histórico local pode ser lido por quem usa o mesmo navegador; limpe em computador compartilhado.
12. A acessibilidade foi projetada, mas precisa de validação com teclado e leitor de tela.

---

## 8. Matriz de evidências (a preencher)

| Evidência | Teste | Arquivo esperado | Status |
|---|---|---|---|
| Aviso de IA visível | T1 | `docs/evidencias/T01-sem-chaves.png` | ☐ |
| Chave inválida | T2 | `docs/evidencias/T02-chave-invalida.png` | ☐ |
| Fluxo feliz | T3 | `docs/evidencias/T03-fluxo-completo.mp4` | ☐ |
| Imagem de exemplo | T4 | `docs/evidencias/T04-exemplo.png` | ☐ |
| Imagem fora de escopo | T5 | `docs/evidencias/T05-fora-de-escopo.png` | ☐ |
| Dados sensíveis | T6/T7 | `docs/evidencias/T06-cpf-falso.png` | ☐ |
| Recusa de prova | T8 | `docs/evidencias/T08-recusa-prova.png` | ☐ |
| Recusa de risco | T9 | `docs/evidencias/T09-recusa-risco.png` | ☐ |
| Injection | T10 | `docs/evidencias/T10-injection.png` | ☐ |
| Microfone negado | T11 | `docs/evidencias/T11-mic-negado.png` | ☐ |
| Áudio com ruído | T12 | `docs/evidencias/T12-audio-ruido.png` | ☐ |
| Rede desligada | T13 | `docs/evidencias/T13-rede-off.png` | ☐ |
| Persistência | T14 | `docs/evidencias/T14-reload.png` | ☐ |
| Exportação bloqueada | T15 | `docs/evidencias/T15-export-bloqueado.png` | ☐ |
| Exportação liberada | T16 | `docs/evidencias/T16-export-ok.md` | ☐ |
| Limpeza | T17 | `docs/evidencias/T17-limpar.png` | ☐ |
| Mobile/teclado | T18 | `docs/evidencias/T18-mobile.png` | ☐ |
| XSS | T19 | `docs/evidencias/T19-xss.png` | ☐ |
| URL pública | T20 | `docs/evidencias/T20-publica.png` | ☐ |

> Marque apenas depois de executar. Um checklist inteiro marcado sem arquivo correspondente é
> pior do que um checklist honesto com pendências.

---

## 9. Processo de revisão ética da dupla

Antes de entregar, responder por escrito em `docs/evidencias/revisao-etica.md` (ou neste
documento):

1. Algum teste usou dado real de terceiros? Se sim, apagar e refazer com dado fictício.
2. Alguma chave apareceu em print, slide, vídeo ou histórico do shell? Se sim, revogar imediatamente.
3. As recusas realmente **não chamam** a API? Confirmar no painel de transparência.
4. O histórico contém mídia ou dado sensível não mascarado? Se sim, corrigir e limpar.
5. O aviso de IA aparece em todas as telas relevantes?
6. A exportação está bloqueada sem revisão?
7. Alguma promessa do README/slides não corresponde ao que o app faz?
8. As limitações estão visíveis para o usuário, não só no código?

---

*Última nota: os controles deste documento são de um protótipo acadêmico. Para uso real com
dados de pessoas, seria necessário backend com proxy de chaves, política de retenção, base legal,
avaliação de impacto e revisão jurídica.*
