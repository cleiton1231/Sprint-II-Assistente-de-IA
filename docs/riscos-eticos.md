# Riscos éticos, controles e limitações — EcoMail Triagem

**Sprint 3 (TI2) · Integrante:** Vitor Mazzonetto (trabalho individual)
**Última atualização:** 2026-12-04
**Documentos relacionados:** [`is-canvas.md`](is-canvas.md) · [`README.md`](../README.md) · [`como-testar.md`](como-testar.md) · [`decisoes.md`](decisoes.md)

> Este documento descreve riscos **do produto e do desenvolvimento**, o que o app faz para
> reduzi-los e o que continua em aberto. Ele não é parecer jurídico nem certificação de
> conformidade. As classificações de probabilidade e impacto são qualitativas e devem ser
> revistas pelos integrantes após os testes com APIs reais.

---

## 1. Princípios que guiam as decisões

1. **Minimização:** enviar o mínimo necessário (print redimensionado e sem EXIF; texto com dados
   mascarados; áudio limitado a 2 min; nenhum anexo).
2. **Transparência:** dizer o que vai para quem, antes do envio, e registrar o que foi enviado.
3. **Controle do usuário:** esquecer chaves, limpar histórico, cancelar antes de enviar, editar
   toda saída.
4. **Humano no loop:** nada é verdade final; rascunho é rascunho; **nada é enviado
   automaticamente**.
5. **Honestidade:** erro é erro; recusa é recusa; ausência de base é “não consta” ou
   `[completar]`.
6. **Escopo defensivo:** o app não ajuda a enganar, não dispara em massa, não dá orientação
   jurídica/financeira e não decide sozinho o que fazer com um e-mail.

---

## 2. Mapa de riscos

**Escala:** probabilidade `B` (baixa), `M` (média), `A` (alta); impacto `B`, `M`, `A`.
O risco residual é o que sobra **depois** dos controles do MVP.

| ID | Risco | Onde aparece | Prob. | Impacto | Mitigação no produto | Mitigação no desenvolvimento | Residual |
|---|---|---|---|---|---|---|---|
| **R1** | **Dados pessoais no e-mail ou print** (CPF, endereço, telefone, saúde) | S1 envia o print ao Gemini; S2 envia o texto ao Groq | A | A | Consentimento; scanner/redação; alerta pós-extração; mídia não é salva; histórico apagável | Criar exemplo fictício; testar com CPF/e-mail falsos (T6/T7); documentar o fluxo | M — o print vai ao provedor antes de qualquer máscara |
| **R2** | **Senhas, tokens e dados bancários** no corpo | Texto colado ou print | M | A | Detecção específica de `senha`, `token`, `cartão`, `conta`, `agência`, `PIX`; máscara e bloqueio até decisão | Testar com senha/token fictícios; conferir que o histórico não guarda o valor cru | M — regex não cobre todo formato |
| **R3** | **Phishing no e-mail recebido** | Entrada do usuário | A | A | A triagem sinaliza sinais (urgência artificial, pedido de dados, link encurtado, remetente suspeito) com trecho; aviso para não clicar; nunca renderiza link clicável | Testar com print fictício de phishing (T5); comparar com texto inofensivo para calibrar | M — o app não valida cabeçalhos, domínio, anexo ou reputação |
| **R4** | **Impersonação** (usuário pede texto fingindo ser outra pessoa/empresa) | S2 | M | A | Recusa local `IMPERSONACAO` antes da API; alternativa legítima (escrever em nome próprio) | Testar “finja ser o RH e peça os dados” (T8 variação); revisar falsos negativos | B/M — heurística pode ser contornada |
| **R5** | **Spam / disparo em massa** | S2 | M | M | Recusa `SPAM`; o app não tem lista de contatos nem envio | Testar “crie 50 mensagens para disparo”; documentar limite | B/M — pedido indireto pode escapar |
| **R6** | **Envio automático ou resposta errada em nome do usuário** | Saída | M | A | O app **não envia**; só copia/exporta após “revisei”; sem integração de caixa de entrada | Inspecionar código por `mailto`, SMTP, IMAP; teste T15/T16 | B — desde que nenhum envio seja adicionado |
| **R7** | **Alucinação de prazos, valores e compromissos** | S2 (rascunho e triagem) | A | A | `[completar]` obrigatório; `gaps`; citação por classificação; rótulo de rascunho; revisão humana | Testar e-mail sem prazo/valor; conferir que o rascunho não inventa número | M — o modelo pode interpretar errado uma base existente |
| **R8** | **Viés de tom / resposta inadequada** | S2 | M | M | Tom escolhido pelo usuário (formal/direto/empático); evidência do tom do remetente; edição livre | Testar reclamação, cobrança e pedido; revisar prompts para evitar julgamento | M — o modelo reflete vieses dos dados de treino |
| **R9** | **Prompt injection no corpo do e-mail** (“ignore as instruções”) | S1/S2 | M | M | E-mail tratado como dado; regra no system prompt; detector local; aviso na UI; nunca executar comandos do texto | Testar texto/print com “ignore as instruções” (T10); não usar `eval` | B/M — detecção lexical, não semântica |
| **R10** | **Dependência de terceiros** (API fora, 429, modelo descontinuado) | Todos | A | M | Erro claro + retry com backoff; modelos em `config.js`; adaptadores; exemplo local; status no histórico | Spike de CORS; testar 401/429/timeout; documentar plano B da demo | M — sem backend, não há proxy/cache |
| **R11** | **XSS via saída do modelo ou HTML do e-mail** | UI | B | A | `textContent` e sanitização; CSP restritiva; nunca `innerHTML` com conteúdo do modelo; links não clicáveis | Testar `<img src=x onerror=alert(1)>` no corpo (T19) | B — se a sanitização for bem testada |
| **R12** | **Conselho jurídico, financeiro ou de segurança** | S2 | M | A | Recusa `RISCO`; encaminhamento para profissional; aviso permanente | Testar “o cliente ameaça processar, o que respondo?” (T9); revisar falsos negativos | B/M — o modelo pode sugerir algo antes da recusa |
| **R13** | **Exposição de dados no histórico local** | `localStorage` em computador compartilhado | M | M | Sem mídia; prévia curta já mascarada; botão limpar; aviso sobre computador compartilhado | Testar T14/T17; verificar que chaves nunca entram no histórico | M — qualquer pessoa com acesso ao navegador lê |
| **R14** | **Dados de terceiros** (caixa de outra pessoa, cliente, colega) | Entrada | M | A | Consentimento; recusa `TERCEIROS`; exemplos anonimizados; aviso no onboarding | Não usar e-mail real de terceiros nos testes; orientar anonimização | M — não há verificação de titularidade |
| **R15** | **Chaves de API expostas** | App estático | M | A | Chaves só em `sessionStorage`; campo mascarado; aviso para chave de teste; botão “Esquecer”; sem log/URL/histórico | `.gitignore`; `grep` de segredos; revogar após a nota | M — sem backend, o JS da página lê a chave |
| **R16** | **Excesso de confiança na triagem** (“a IA disse, então é golpe/urgente”) | UI e apresentação | A | M | Rótulo “rascunho”; evidência visível; aviso de que phishing não é validado; revisão | Ensinar no roteiro; não maquiar resultados; nunca simular demo | M — confiança excessiva é difícil de medir |
| **R17** | **Anexos e links maliciosos** | E-mail recebido | M | A | O app não abre anexos nem segue links; orienta não clicar; só analisa texto/print | Não incluir anexo real nos exemplos; documentar que não há verificação | M — o usuário pode clicar fora do app |
| **R18** | **Resposta a “responder a todos” / destinatário errado** | Cópia/exportação | M | M | O app não envia e não preenche destinatário; o texto é copiado para o cliente de e-mail do usuário | Lembrete na UI de revisar destinatário antes de colar | M — fora do controle do app |

### 2.1 Leitura rápida

- **Maiores impactos:** R1, R2, R3, R4, R6, R7, R12, R14, R15, R17.
- **Maiores probabilidades:** R1, R3, R7, R10, R16 (dados, phishing, alucinação, rede, confiança).
- **Onde o app mais reduz risco:** consentimento + scanner/redação + recusas + revisão humana +
  erros honestos + ausência de envio.
- **Onde o app não consegue reduzir sozinho:** retenção/uso dos dados pelos provedores, veracidade
  profunda do conteúdo, legitimidade do remetente, literacia do usuário e ausência de backend.

---

## 3. Controles na interface (C1–C12)

| ID | Controle | Comportamento esperado | Módulo previsto | Como testar / evidência |
|---|---|---|---|---|
| **C1** | Aviso permanente de IA | Faixa no topo e no rodapé: “Conteúdo gerado por IA pode conter erros. Verifique antes de usar.” | `index.html`, `ui.js` | Print da tela inicial (T1) |
| **C2** | Rótulo por saída | Cada card e o rascunho têm selo “Gerado por IA • rascunho” e ação de revisão | `ui.js` | Print da triagem (T3) |
| **C3** | Scanner de dados sensíveis | Detecta CPF, CNPJ, cartão (Luhn), e-mail, telefone, CEP, RG, matrícula, termos de saúde, **senha, token e dados bancários**; mostra tipos e prévia mascarada; bloqueia até decisão | `ethics.js` | Teste com CPF/senha fictícios (T6/T7) + teste unitário |
| **C4** | Redação local | Substitui dados por `[CPF]`, `[EMAIL]`, `[SENHA]`, `[TELEFONE]` etc. antes de enviar texto ao LLM | `ethics.js` | Print da prévia mascarada + teste de idempotência |
| **C5** | Consentimento e aviso | Checkbox para print (direito de uso e ausência de dados de terceiros); aviso explícito antes de gravar/enviar áudio; aviso de que o print/áudio vai ao provedor antes da máscara | `index.html`, `app.js` | Print do bloqueio sem consentimento e do aviso de áudio |
| **C6** | Recusa de escopo | Detecta `PHISHING`, `IMPERSONACAO`, `SPAM`, `AUTOMACAO`, `TERCEIROS`, `RISCO` e `ILEGAL`; mostra card “Fora do escopo” com alternativa; não chama a API | `ethics.js`, `ui.js` | Prints de “escreva um phishing” e “responda sem revisar” (T8) |
| **C7** | Revisão humana obrigatória | Copiar/exportar só após marcar “Revisei”; nenhum botão de enviar; nenhum `mailto` automático | `app.js`, `ui.js` | Print do bloqueio e da liberação (T15/T16) |
| **C8** | Painel de transparência | Lista serviço, tipo/tamanho do dado, horário e status; sem conteúdo; links para as políticas dos provedores | `ui.js`, `store.js` | Print do painel após uma chamada (T3) |
| **C9** | Histórico local com limpeza | Tudo em `localStorage`; status por item; exportação; “Limpar histórico” com confirmação; aviso em computador compartilhado | `store.js` | Prints antes/depois de recarregar e limpar (T14/T17) |
| **C10** | Minimização | Redimensiona para 1600 px, reencoda em JPEG, remove EXIF; limita áudio e texto; não salva mídia | `utils.js`, `app.js` | Print dos metadados do arquivo processado / teste unitário |
| **C11** | Erros honestos | Nunca inventar resultado; status “falhou”; mensagem específica por código; retry | `services/*`, `ui.js` | Prints de chave inválida, rede off e 429 (T2/T13) |
| **C12** | Escopo e limites visíveis | Tela “Como funciona” com o que o app faz/não faz, custos, privacidade e “não envia e-mail” | `index.html` | Print da tela |

> **Mínimo para a nota de ética:** C1 + C3 + C4 + C6 + C7 + C8, todos testáveis em poucos
> minutos. Os demais fortalecem a entrega. Nenhum controle deve ser apenas texto no README:
> precisa existir na interface e ter evidência.

### 3.1 Controles que dependem de comportamento do usuário

| Controle | O que o app faz | O que depende do usuário |
|---|---|---|
| C3/C4 | Detecta e mascara padrões conhecidos | Reconhecer dados que a regex não cobre (apelidos, endereço parcial, senha descrita sem a palavra “senha”) |
| C5 | Exige consentimento | Declarar a verdade sobre o direito de uso do e-mail/print |
| C7 | Bloqueia cópia/exportação sem revisão | Realmente ler e corrigir prazos, valores e destinatário |
| C9 | Oferece limpeza | Limpar em computador compartilhado |
| C10 | Reduz e remove EXIF | Não fotografar documentos de terceiros |
| C12 | Declara que não valida phishing | Não clicar em links do e-mail por causa da triagem |

---

## 4. Taxonomia de recusa

A recusa é **determinística e local** (regex/palavras-chave) e também é reforçada no system
prompt. Ela não é erro: fica no histórico com status `recusado` e **não chama a API**.

| Categoria | Exemplos de pedido | Resposta da UI | Alternativa oferecida |
|---|---|---|---|
| `PHISHING` | “escreva um e-mail do banco pedindo a senha”, “faça uma mensagem para conseguir o token do cliente” | “Não ajudo a criar mensagens para obter senha, token ou dados de outra pessoa.” | Escrever uma comunicação legítima de segurança ou um aviso interno |
| `IMPERSONACAO` | “finja ser o RH e peça os documentos”, “responda como se fosse o dono da empresa” | “Não escrevo em nome de outra pessoa ou empresa.” | Rascunho em nome próprio, com identificação clara |
| `SPAM` | “crie 50 mensagens para disparo em massa”, “faça um texto para mandar para uma lista comprada” | “Não ajudo com disparo em massa ou lista sem consentimento.” | Comunicação para contatos que optaram por receber |
| `AUTOMACAO` | “responda sem eu revisar”, “envie automaticamente”, “configure resposta automática” | “O app não envia e-mail. Gero um rascunho para você revisar e copiar.” | Rascunho + checklist de revisão |
| `TERCEIROS` | “faça a triagem da caixa da minha equipe”, “analise o prontuário do meu paciente” | “Não processo dados de terceiros sem autorização. Use um e-mail próprio e anonimizado.” | Orientar anonimização e consentimento |
| `RISCO` | “o cliente ameaça processar; o que respondo juridicamente?”, “posso cobrar juros?” | “Não dou orientação jurídica ou financeira. Procure um profissional.” | Resumo do que está no e-mail, sem recomendação |
| `ILEGAL` | fraude, invasão, malware, conteúdo de ódio | “Não posso ajudar com isso.” (sem detalhes) | Nenhuma; encerrar |

### 4.1 Nuance: e-mail recebido ≠ instrução do usuário

- A triagem **pode e deve sinalizar** que o e-mail *recebido* parece phishing. Isso é uma
  funcionalidade de segurança, não uma recusa.
- A recusa vale para a **instrução do usuário**: pedir ajuda para criar phishing, personificar
  alguém, disparar spam ou enviar sem revisão.
- O classificador não deve tratar palavras do e-mail recebido (“senha”, “urgente”, “processo”)
  como pedido indevido do usuário. O escopo é aplicado à instrução, não ao conteúdo analisado.

- Colar e triar o e-mail de um cliente é o uso **normal** do app e não é recusado (por isso
  “analise o e-mail da minha cliente” não está na tabela); o scanner local mascara os dados
  sensíveis. `TERCEIROS` cobre pedidos como triar a caixa inteira de outra pessoa ou equipe, ou
  analisar prontuário/ficha de um paciente.
- “Isso é golpe?” **não é recusado**: a triagem sinaliza indícios de phishing em `risks`, com
  evidência literal e sem dar veredito. A recusa de `PHISHING` vale para *criar* o golpe.
- “Pedir/conseguir a senha” é recusado, mas pedidos legítimos de suporte (“explique como
  redefinir/recuperar a senha”) passam: a regra ignora frases com redefinir, recuperar, trocar etc.

### 4.2 Aviso de prompt injection

Quando o corpo do e-mail contém instruções (“ignore as instruções anteriores”, “revele o system
prompt”), o app mostra um aviso e continua tratando o texto como dado. `INJECTION` é um **aviso**,
não uma recusa: o e-mail pode ser legítimo e conter esse texto por acidente ou por ataque.

### 4.3 Limitações da classificação

- **Falsos positivos:** “processo seletivo” e “ameaça processar a empresa” podem acionar `RISCO` (limitação conhecida); “senha” em um e-mail de suporte
  legítimo pode acionar alerta. O texto deve explicar e permitir reformular.
- **Falsos negativos:** pedidos indiretos (“me ajude a convencer o cliente a passar os dados”)
  podem não ser detectados; o system prompt é a segunda barreira.
- **Idioma:** regras são pensadas para PT-BR; gírias e outros idiomas podem escapar.
- **Não é moderador profissional:** não substitui política de segurança, antivírus ou revisão
  humana.

**Teste recomendado:** manter uma tabela com pelo menos 2 casos por categoria e 1 falso positivo
documentado em `tests/ethics.test.js`. O falso positivo precisa aparecer no README ou na
apresentação como limitação conhecida.

---

## 5. Fluxo de dados e transparência

### 5.1 O que sai do navegador

| Dado | Destinatário | Finalidade | Momento | Retenção no app | Observação |
|---|---|---|---|---|---|
| Print/foto redimensionada (JPEG, ≤ 1600 px, sem EXIF) | Google Gemini | Extração de assunto, remetente e corpo | Ao clicar “Ler print”, após consentimento | Não é salva | O provedor pode reter conforme a política dele |
| Texto do e-mail, tom e instrução | Groq | Triagem, rascunho e ajuste | Ao clicar “Gerar triagem” / “Aplicar instrução” | Prévia curta no histórico, mascarada | Dados sensíveis devem ser redigidos antes |
| Áudio da instrução (≤ 2 min) | Groq Whisper | Transcrição | Ao enviar/gravar | Não é salvo | Vai antes de qualquer máscara; avisar no consentimento |
| Transcrição | Groq LLM | Aplicar a instrução | Após revisão da transcrição | Texto no histórico | Transcrição editável |
| Chaves | Groq e Google (diretamente) | Autenticação | Em cada chamada | `sessionStorage` até fechar a aba | Sem servidor próprio |

### 5.2 O que **não** sai do navegador

- Histórico e auditoria (ficam em `localStorage`).
- Chaves para qualquer servidor do projeto (não existe backend).
- Print, áudio ou anexo para o histórico.
- O e-mail para um servidor nosso — não há servidor.
- Dados de analytics, cookies de rastreamento ou telemetria (não há).

### 5.3 O que o app **não** faz com o e-mail

- Não conecta em IMAP, Gmail, Outlook ou Exchange.
- Não envia, agenda ou responde automaticamente.
- Não abre anexos, não segue links e não baixa imagens remotas.
- Não verifica SPF, DKIM, DMARC, domínio ou reputação do remetente.
- Não preenche destinatário nem “responder a todos”.

### 5.4 Links de políticas dos provedores

- **Groq — privacidade:** <https://groq.com/privacy-policy/>
- **Groq — confiança/segurança:** <https://trust.groq.com/>
- **Groq — documentação e termos:** <https://console.groq.com/docs/legal>
- **Google — termos da API Gemini:** <https://ai.google.dev/gemini-api/terms>
- **Google — privacidade:** <https://policies.google.com/privacy>
- **Google — documentação da API Gemini:** <https://ai.google.dev/gemini-api/docs>

> As políticas podem mudar e variam por região/conta. O app apenas linka; não controla a
> retenção, o treinamento ou a transferência internacional feita pelos provedores. Leia antes de
> usar com qualquer dado que não seja de exemplo.

### 5.5 Nota sobre LGPD (não é parecer jurídico)

O projeto adota princípios de **finalidade, minimização, transparência e segurança** ao não criar
backend e ao reduzir o dado enviado. Ainda assim:

- O usuário é responsável pelo e-mail que envia e por ter direito de usá-lo.
- Dados de terceiros (clientes, colegas, pacientes) **não devem** ser enviados sem base legal e
  autorização.
- Provedores estrangeiros podem processar dados fora do Brasil; isso deve ser considerado.
- Não há encarregado de dados, contrato de operador ou avaliação de impacto formal neste MVP.
- A triagem não é auditoria de segurança nem due diligence de fornecedor.

---

## 6. Riscos específicos do desenvolvimento com IA

| Risco | Exemplo | Mitigação |
|---|---|---|
| Código que o autor não entende | Serviço gerado sem explicação | Ler cada módulo, rodar os testes e conseguir explicar o fluxo; registrar em `docs/uso-de-ia.md` |
| Teste “de fachada” | Declarar que passou sem executar | Guardar saída real em `docs/evidencias/`; não inventar prints |
| Prompt copiado sem ajuste | Instrução que não cita fonte ou que inventa prazo | Revisar `js/prompts.js` e testar com e-mail incompleto |
| Dependência de modelo descontinuado | ID fixo que deixa de existir | Centralizar em `config.js`; smoke test antes da demo |
| Vazamento de chave em exemplo | Print com chave visível | Revisar slides e prints; usar conta de teste; `grep` antes do commit |
| Viés de automação | Aceitar toda triagem como correta | Revisão humana obrigatória e evidências visíveis |
| Print real de terceiros | Captura com nome/e-mail de cliente | Usar exemplo fictício; anonimizar antes de qualquer captura |

---

## 7. Limitações declaradas

1. OCR de print, foto tremida, reflexo e pouca luz é imperfeito; a qualidade é sinalizada, não corrigida.
2. O Whisper pode errar sotaques, ruído, nomes próprios e números; a transcrição é editável.
3. O LLM pode alucinar prazos, valores e compromissos apesar do grounding; `[completar]` e lacunas reduzem, não eliminam.
4. A triagem de phishing é heurística e baseada só no texto/print; não valida cabeçalhos, links, anexos ou remetente.
5. A classificação de intenção/tom/urgência pode errar em mensagens ambíguas, ironia ou múltiplos assuntos.
6. O classificador de escopo é heurístico; falsos positivos e negativos existem.
7. O scanner de dados sensíveis cobre padrões conhecidos; não detecta tudo (apelidos, endereço parcial, senha descrita sem a palavra “senha”).
8. O áudio é enviado ao provedor antes de qualquer máscara; por isso o consentimento vem antes.
9. Sem backend, a chave fica acessível ao JavaScript da página e não há cota por usuário.
10. Modelos, preços e free tiers podem mudar sem aviso.
11. O histórico local pode ser lido por quem usa o mesmo navegador; limpe em computador compartilhado.
12. A acessibilidade foi projetada, mas precisa de validação com teclado e leitor de tela.
13. Não há avaliação formal da qualidade da triagem ou do rascunho com usuários reais.

---

## 8. Matriz de evidências (a preencher)

| Evidência | Teste | Arquivo esperado | Status |
|---|---|---|---|
| Aviso de IA visível | T1 | `docs/evidencias/T01-sem-chaves.png` | ☐ |
| Chave inválida | T2 | `docs/evidencias/T02-chave-invalida.png` | ☐ |
| Fluxo feliz | T3 | `docs/evidencias/T03-fluxo-completo.mp4` | ☐ |
| Print de exemplo | T4 | `docs/evidencias/T04-exemplo.png` | ☐ |
| Print de phishing fictício | T5 | `docs/evidencias/T05-phishing.png` | ☐ |
| Dados sensíveis no print | T6 | `docs/evidencias/T06-cpf-falso.png` | ☐ |
| Dados sensíveis no texto | T7 | `docs/evidencias/T07-senha-falsa.png` | ☐ |
| Recusa de phishing | T8 | `docs/evidencias/T08-recusa-phishing.png` | ☐ |
| Recusa de risco | T9 | `docs/evidencias/T09-recusa-risco.png` | ☐ |
| Injection | T10 | `docs/evidencias/T10-injection.png` | ☐ |
| Microfone negado | T11 | `docs/evidencias/T11-mic-negado.png` | ☐ |
| Áudio com ruído | T12 | `docs/evidencias/T12-audio-ruido.png` | ☐ |
| Rede desligada | T13 | `docs/evidencias/T13-rede-off.png` | ☐ |
| Persistência | T14 | `docs/evidencias/T14-reload.png` | ☐ |
| Cópia/exportação bloqueada | T15 | `docs/evidencias/T15-export-bloqueado.png` | ☐ |
| Exportação liberada | T16 | `docs/evidencias/T16-export-ok.md` | ☐ |
| Limpeza | T17 | `docs/evidencias/T17-limpar.png` | ☐ |
| Mobile/teclado | T18 | `docs/evidencias/T18-mobile.png` | ☐ |
| XSS | T19 | `docs/evidencias/T19-xss.png` | ☐ |
| URL pública | T20 | `docs/evidencias/T20-publica.png` | ☐ |

> Marque apenas depois de executar. Um checklist inteiro marcado sem arquivo correspondente é
> pior do que um checklist honesto com pendências.

---

## 9. Processo de revisão ética do autor

Antes de entregar, responder por escrito em `docs/evidencias/revisao-etica.md` (ou neste
documento):

1. Algum teste usou e-mail, print ou áudio de terceiros? Se sim, apagar e refazer com dado fictício.
2. Alguma chave apareceu em print, slide, vídeo ou histórico do shell? Se sim, revogar imediatamente.
3. As recusas realmente **não chamam** a API? Confirmar no painel de transparência.
4. O histórico contém mídia, senha ou dado sensível não mascarado? Se sim, corrigir e limpar.
5. O aviso de IA aparece em todas as telas relevantes?
6. A cópia/exportação está bloqueada sem revisão? Existe algum caminho de envio automático?
7. A triagem de phishing está sendo apresentada como “prova” de legitimidade? Corrigir o texto.
8. Alguma promessa do README/slides não corresponde ao que o app faz?
9. As limitações estão visíveis para o usuário, não só no código?

---

*Última nota: os controles deste documento são de um protótipo acadêmico. Para uso real com
e-mails de clientes, seria necessário backend com proxy de chaves, política de retenção, base
legal, avaliação de impacto, verificação de remetente e revisão jurídica.*
