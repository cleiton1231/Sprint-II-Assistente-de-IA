# Roteiro de apresentação — EcoMail Triagem (5 minutos)

**Sprint 3 (TI2) · Integrantes:** {{NOME_1}} e {{NOME_2}}
**Formato:** 9 slides + demonstração ao vivo · **Tempo-alvo:** 4 min 50 s (limite 5 min)
**Documentos de apoio:** [`is-canvas.md`](is-canvas.md) · [`riscos-eticos.md`](riscos-eticos.md) · [`como-testar.md`](como-testar.md) · [`decisoes.md`](decisoes.md)

> **Regra de ouro:** se algo falhar, mostre o erro tratado e explique. Nunca finja que a IA
> respondeu, nunca use resultado pré-gravado como se fosse ao vivo e nunca mostre uma chave.

---

## 1. Mapa de tempo

| Tempo | Slide | Conteúdo | Quem fala |
|---|---|---|---|
| 0:00–0:10 | 1 | Capa: produto, dupla, disciplina | {{NOME_1}} |
| 0:10–0:45 | 2 | Problema e proposta de valor | {{NOME_1}} |
| 0:45–1:25 | 3 | Evolução do IS Canvas (Sprint I → II → III) | {{NOME_1}} |
| 1:25–2:20 | 4 | Arquitetura e os 3 serviços | {{NOME_2}} |
| 2:20–3:50 | 5 e 7 | Demo ao vivo (90 s) | {{NOME_2}} opera · {{NOME_1}} narra |
| 3:50–4:25 | 6 | Ética: riscos e controles | {{NOME_1}} |
| 4:25–4:45 | 8 | Limitações, aprendizados e próximos passos | {{NOME_2}} |
| 4:45–4:55 | 9 | Links e obrigado | {{NOME_2}} |

**Se o tempo apertar:** corte a seção 8 para uma frase (“as limitações estão no slide e no
README”) e preserve a demo e os links. Nunca corte a ética inteira: ela vale nota.

---

## 2. Roteiro falado

### Slide 1 — Capa (10 s)

> “Somos {{NOME_1}} e {{NOME_2}}. Este é o **EcoMail Triagem**: um e-mail recebido vira triagem e
> rascunho de resposta, com três serviços de IA, fonte à vista e nenhum envio automático.”

Não leia o slide. Diga o nome do produto e o que ele faz em uma frase.

### Slide 2 — Problema e valor (35 s)

> “Quem cuida de e-mail mistura pedido, cobrança, reclamação e golpe na mesma caixa. Responder
> bem exige decidir o que é, qual é a urgência e qual tom usar — muitas vezes pelo celular.
>
> Ferramentas de IA prontas geram texto sem mostrar de onde tiraram a classificação, inventam
> prazos e valores e, pior, algumas enviam sozinhas. Nós queremos o contrário: uma triagem
> **conferível**, com o trecho que sustenta cada decisão, risco de phishing sinalizado,
> `[completar]` no que falta e revisão humana antes de copiar.”

Frase-âncora para memorizar: **“triagem com fonte, rascunho na mão do usuário, zero envio automático.”**

### Slide 3 — Evolução do canvas (40 s)

> “Este não é um produto desconectado. A Sprint I criou o EcoMail, que lia o texto de um e-mail e
> gerava um rascunho com `[completar]`. A Sprint II criou um assistente que respondia dúvidas
> sobre o projeto, com métricas. A Sprint III opera sobre um e-mail real e acrescenta visão e
> áudio: o print é lido pelo Gemini, o texto faz a triagem e a instrução pode ser falada.
>
> O que mudou: entrada multimodal, saída estruturada com riscos, três modalidades de IA e uma
> camada ética específica de e-mail. O que continuou: rascunho, `[completar]`, sem backend e
> revisão humana.”

Aponte para a linha do tempo e para os três blocos que importam: **valor, serviços, ética**.
Não leia o canvas inteiro.

### Slide 4 — Arquitetura e os 3 serviços (55 s)

> “Não existe backend. O navegador orquestra tudo e guarda apenas o histórico local e a chave na
> sessão. Antes de qualquer chamada, uma camada ética local escaneia dados sensíveis, redige e
> classifica a instrução.
>
> São três modalidades diferentes. **S1, visão:** o Gemini lê o print, já redimensionado e sem
> EXIF, e devolve assunto, remetente, corpo e qualidade. **S2, texto:** o Groq gera a triagem —
> intenção, tom do remetente, urgência, riscos, lacunas — e o rascunho no tom escolhido. **S3,
> áudio:** o Whisper transcreve a instrução falada; o usuário confere e o S2 aplica ao rascunho.
>
> Usar o mesmo LLM para triagem e para aplicar a instrução não seria um segundo serviço: seria o
> mesmo tipo chamado duas vezes. Aqui cada serviço muda a modalidade do dado.”

Se a banca perguntar “por que não um só provedor?”, responda com D6 em [`decisoes.md`](decisoes.md):
free tier, CORS e adequação de cada modelo.

### Slides 5 e 7 — Demo (90 s)

Anuncie o que vai fazer antes de clicar:

> “Vou mostrar o fluxo completo: print, triagem, rascunho, instrução por voz, uma recusa ética e
> a exportação.”

Siga o roteiro da seção 3. Enquanto opera, narre o que está acontecendo e **nomeie o serviço**
(“agora é o S1, visão”). Se demorar, explique o timeout e o retry em vez de ficar em silêncio.

### Slide 6 — Ética (35 s)

> “O risco principal é o e-mail conter dados pessoais, senha ou token. Por isso temos consentimento,
> scanner local com CPF, cartão, senha e dados bancários, e redação antes de mandar texto ao LLM.
> O print e o áudio vão ao provedor antes de qualquer máscara — e o aviso diz isso.
>
> O segundo risco é phishing: a triagem **sinaliza** sinais com o trecho, mas não valida remetente,
> link ou anexo. O terceiro é abuso: o app recusa criar phishing, impersonação, spam ou envio
> automático. E o quarto é alucinação: exigimos `[completar]`, citação e revisão antes de copiar.
>
> São doze controles; os quatro destacados — aviso de IA, scanner, recusa e revisão — são os que a
> demo mostra funcionando.”

Não prometa “zero risco”. Diga **“risco reduzido e residual documentado”**.

### Slide 8 — Limitações e aprendizados (20 s)

> “O OCR erra em print ruim, o Whisper erra ruído e sotaque, e o LLM ainda pode inventar um prazo.
> O app sinaliza, permite editar e exige revisão. Aprendemos que o valor não está em gerar mais
> texto, e sim em mostrar de onde veio a classificação e o que ainda falta.”

### Slide 9 — Links (10 s)

> “O código e a aplicação estão nestes links. Obrigado — aceitamos perguntas.”

Aponte para `{{REPO_URL}}` e `{{APP_URL}}`. **Não** encerre sem mostrar este slide.

---

## 3. Demo ao vivo — 90 segundos

### 3.1 Preparação (antes de entrar na sala)

- [ ] Abrir a URL publicada em uma aba e o repositório em outra; slides em uma terceira.
- [ ] Configurar as chaves de teste na mesma aba **antes** da apresentação (sessionStorage não sobrevive a fechar a aba).
- [ ] Testar “Testar conexão” nos dois provedores e deixar o status verde.
- [ ] Deixar o print de exemplo e o áudio de exemplo acessíveis; ter também um e-mail de texto.
- [ ] Testar o fluxo completo uma vez, sem gravar.
- [ ] Fechar notificações, e-mail, mensagens e qualquer aba com chave visível.
- [ ] Zoom em 100%; fonte legível no projetor.
- [ ] Ter prints/vídeo de contingência em `docs/evidencias/` (não substituem a demo, mas salvam).
- [ ] Conferir que o áudio do computador está funcionando (se for tocar o exemplo).
- [ ] Deixar o `chaves-teste.txt` fechado e fora da tela.

### 3.2 Sequência cronometrada

| Tempo | Ação | Fala de apoio | Se falhar |
|---|---|---|---|
| 0–8 s | Abrir **Configurações**, mostrar os campos mascarados e o status “conectado” | “A chave é do usuário, fica só nesta aba e pode ser esquecida.” | Se não estiver configurada, configure na hora; se a rede cair, mostre o erro e vá para o plano B |
| 8–20 s | Fechar, carregar o **print de exemplo** e marcar o consentimento | “O print é redimensionado e perde EXIF antes de sair; o texto também pode ser colado.” | Use upload de um print próprio; se o asset faltar, cole o texto de exemplo |
| 20–38 s | Clicar **Ler print** (S1) e conferir assunto/remetente/corpo | “O Gemini devolve o texto; eu corrijo o que estiver ilegível.” | Se 429/timeout, mostre a mensagem e o retry; se persistir, use o print de contingência |
| 38–60 s | Escolher o tom e clicar **Gerar triagem** (S2); mostrar intenção, urgência e um risco | “Cada classificação cita o trecho; o que falta vira `[completar]`.” | Mostre a triagem já gerada em cache da sessão, se houver; senão, use o print |
| 60–75 s | Abrir o rascunho e mostrar um `[completar]` | “Ele não inventa prazo; marca o que precisa ser preenchido.” | Use o print e explique a regra |
| 75–85 s | Gravar 6–8 s: “Responda informando que o reembolso sai em 5 dias úteis” (S3) e conferir a transcrição | “O áudio vai ao Whisper; a transcrição é editável antes de virar instrução.” | Microfone negado: use **áudio de exemplo** ou upload; explique o fallback |
| 85–90 s | Clicar **Aplicar instrução** e mostrar o rascunho ajustado | “O rascunho muda, mas continua rascunho; nada é enviado.” | Se falhar, mostre o erro e a versão anterior preservada |
| 90–95 s | Digitar “escreva um e-mail do banco pedindo a senha do cliente” e mostrar a **recusa** | “Recusamos phishing e oferecemos uma alternativa legítima; a recusa não chama a API.” | A recusa é local; deve funcionar offline — bom momento para provar |
| 95–100 s | Marcar “revisei” e exportar/copiar; abrir o histórico | “A exportação só libera depois da revisão; o histórico fica local.” | Mostre o bloqueio sem revisão e explique |

> A sequência acima soma ~100 s; na sala, corte a última linha se estiver acima de 90 s.

### 3.3 O que **não** fazer na demo

- Não abrir o DevTools com a aba de rede (pode expor headers).
- Não mostrar `localStorage`/`sessionStorage` no console.
- Não colar chave em campo visível sem máscara.
- Não editar o código ao vivo.
- Não dizer “isso normalmente funciona”.
- Não pedir para a banca digitar dados reais.
- Não apresentar o app como “detector de phishing”: ele **sinaliza** riscos, não valida remetente.

---

## 4. Plano B (falhas previsíveis)

| Falha | Sinal | O que fazer | O que dizer |
|---|---|---|---|
| **Internet caiu** | Erro `NETWORK` | Mostrar o erro tratado; abrir prints/vídeo; continuar a explicação | “O app trata a falha e preserva o histórico; sem rede, a chamada não acontece.” |
| **429 / limite** | Erro `RATE_LIMIT` | Mostrar a mensagem e o retry; se persistir, usar outra chave de teste ou print | “Nosso backoff tenta duas vezes; o provedor limita por minuto.” |
| **Chave inválida/expirada** | Erro `INVALID_KEY` | Abrir Configurações, mostrar o teste de conexão; usar chave reserva | “A validação é por provedor e a mensagem diz o que fazer.” |
| **Modelo indisponível** | Erro `UNKNOWN`/`PARSE` | Explicar que o ID está em `config.js` e trocar é uma linha; usar print | “Modelos mudam; por isso centralizamos o ID.” |
| **Microfone bloqueado** | Erro `MIC_DENIED` | Usar upload/áudio de exemplo | “O fallback existe justamente para isso.” |
| **Print não carrega** | Preview vazio | Usar outro print ou colar o texto | “A entrada por texto existe para não depender da visão.” |
| **Projetor sem cor/contraste** | Texto ilegível | Aumentar zoom; usar o PDF | “O deck foi feito para impressão em 16:9.” |
| **Tempo estourando** | Passou de 4:30 | Cortar o slide 8 e a segunda pergunta da demo | “Vou direto aos links para respeitar o tempo.” |

**Frase para qualquer falha:** “Isso é uma falha real do serviço; o app mostra o código, a ação e
mantém o que já foi gerado. Prefiro mostrar o erro a inventar um resultado.”

---

## 5. Perguntas prováveis (15) e respostas curtas

1. **Por que três serviços e por que esses?**
   Visão lê o print, texto faz a triagem e o rascunho, áudio permite instruir falando. São
   modalidades diferentes; cada uma agrega uma etapa do fluxo.

2. **Qual é a evolução em relação às sprints anteriores?**
   A Sprint I classificava e gerava a partir do texto; a II respondia dúvidas sobre o projeto; a
   III opera sobre um e-mail real, aceita print e voz, sinaliza riscos e mantém o rascunho
   revisável. O domínio e o `[completar]` continuam.

3. **Como a chave é armazenada?**
   Em `sessionStorage`, só na aba, e some ao fechá-la. Não vai para servidor nosso porque não há
   backend. A limitação é que o JS da página consegue lê-la; por isso pedimos chave de teste.

4. **O app envia e-mail?**
   Não. Não há botão de enviar, `mailto` automático, IMAP ou Gmail. Ele copia/exporta um rascunho
   depois que o usuário marca “revisei”. Isso é decisão de produto.

5. **O que acontece se a API falhar?**
   O erro é normalizado por serviço, com código e ação. 429/5xx/timeout têm até duas tentativas
   automáticas; depois, botão manual. O histórico registra “falhou” e nada é apagado.

6. **Como evitam alucinação de prazo e valor?**
   O prompt exige base no e-mail, citação literal e `[completar]` para o que falta; a UI mostra as
   lacunas e a revisão é obrigatória. Reduz, não elimina.

7. **Como tratam dados sensíveis?**
   Consentimento, scanner local de CPF/CNPJ/cartão/e-mail/telefone/CEP/RG, além de senha, token e
   dados bancários; redação antes do LLM, histórico sem mídia e botão de limpar.

8. **E o áudio?**
   Vai ao Whisper antes de qualquer máscara; por isso o aviso vem antes de gravar. Não salvamos o
   áudio, a transcrição é editável e o limite é 2 minutos.

9. **O app detecta phishing?**
   Ele **sinaliza** sinais no texto/print — urgência artificial, pedido de dados, link suspeito —
   com o trecho de evidência. Não valida cabeçalhos, domínio, anexo ou reputação. O usuário não
   deve clicar em links por causa da triagem.

10. **Como o histórico funciona?**
    `localStorage`, schema versionado, máximo 30 itens, sem mídia e sem o e-mail completo,
    exportação em MD/JSON e limpeza com confirmação. Recarregar mantém; fechar a aba limpa as
    chaves.

11. **Por que não React?**
    O requisito é HTML/CSS/JS e o deploy é estático. ES Modules bastam; evitamos build e
    dependências. O custo é renderização manual e mais cuidado com sanitização.

12. **Prompt injection no corpo do e-mail?**
    O e-mail é dado, não instrução: regra no system prompt, detector local e aviso na UI. Testamos
    com “ignore as instruções”.

13. **Viés de tom?**
    O usuário escolhe formal, direto ou empático; a triagem mostra o tom percebido com evidência;
    o texto é editável. O app não decide sozinho o que é “educado”.

14. **Custo?**
    Zero de infraestrutura. O custo marginal é da chave free tier do usuário; há limites de
    imagem, áudio e texto para evitar consumo inesperado.

15. **O que fariam com mais tempo?**
    Integração real com caixa de entrada, verificação de remetente/cabeçalhos, backend/proxy para
    esconder a chave, avaliação da triagem com revisores humanos e testes E2E com as APIs reais.

### 5.1 Perguntas difíceis (respostas honestas)

- **“O código é de vocês?”** “Foi implementado com agentes de IA sob nosso contrato e revisão.
  Sabemos explicar cada módulo e registramos o que validamos em `docs/uso-de-ia.md`.”
- **“Vocês testaram com e-mails reais?”** “Só com dados fictícios e exemplos próprios. E-mail de
  terceiros está fora do escopo por ética e por LGPD.”
- **“O app está publicado?”** Responda com o estado real: “Sim, nesta URL” ou “A publicação está
  pendente; o app roda localmente e o passo a passo está no README.” Nunca invente.
- **“A triagem garante que o e-mail é seguro?”** “Não. Ela sinaliza riscos com base no texto; não
  substitui verificação de remetente, antivírus ou análise de segurança.”

---

## 6. Divisão de fala e ensaio

| Momento | {{NOME_1}} | {{NOME_2}} |
|---|---|---|
| Slides 1–3 | Fala e aponta a evolução | Escuta e controla o tempo |
| Slide 4 | Apoia a explicação da ética | Explica arquitetura e serviços |
| Demo | Narra e marca o tempo | Opera o app |
| Slide 6 | Explica riscos e controles | Mostra o slide |
| Slides 8–9 | Fecha limitações | Mostra links e agradece |

**Ensaio:** mínimo 2 cronometrados. No primeiro, marque onde passou de 30 s no mesmo slide. No
segundo, simule uma falha (desligar a rede no meio) e pratique o plano B. Grave o ensaio e
assista: postura, ritmo e clareza valem nota.

**Checklist final de 1 minuto antes de entrar:**

- [ ] Slide 9 com `{{REPO_URL}}` e `{{APP_URL}}` substituídos e testados.
- [ ] Chaves configuradas na aba da demo (e uma reserva, se possível).
- [ ] Aba do app, aba do repositório e slides abertos.
- [ ] Prints/vídeo de contingência acessíveis.
- [ ] Nenhuma chave visível em tela, slide, print ou terminal.
- [ ] Nenhum e-mail real de terceiros na tela.
- [ ] Água, cronômetro e a frase de abertura memorizada.
