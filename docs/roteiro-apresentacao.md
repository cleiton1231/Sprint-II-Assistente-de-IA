# Roteiro de apresentação — EstudoAtivo (5 minutos)

**Sprint 3 (TI2) · Integrantes:** {{NOME_1}} e {{NOME_2}}
**Formato:** 9 slides + demonstração ao vivo · **Tempo-alvo:** 4 min 50 s (limite 5 min)
**Documentos de apoio:** [`is-canvas.md`](is-canvas.md) · [`riscos-eticos.md`](riscos-eticos.md) · [`como-testar.md`](como-testar.md)

> **Regra de ouro:** se algo falhar, mostre o erro tratado e explique. Nunca finja que a IA
> respondeu, nunca use resultado pré-gravado como se fosse ao vivo e nunca mostre uma chave.

---

## 1. Mapa de tempo

| Tempo | Slide | Conteúdo | Quem fala |
|---|---|---|---|
| 0:00–0:10 | 1 | Capa: produto, dupla, disciplina | {{NOME_1}} |
| 0:10–0:50 | 2 | Problema e proposta de valor | {{NOME_1}} |
| 0:50–1:35 | 3 | IS Canvas em uma tela | {{NOME_1}} |
| 1:35–2:35 | 4 | Arquitetura e os 3 serviços | {{NOME_2}} |
| 2:35–4:05 | 5 e 7 | Demo ao vivo (90 s) | {{NOME_2}} opera · {{NOME_1}} narra |
| 4:05–4:45 | 6 | Ética: riscos e controles | {{NOME_1}} |
| 4:45–4:55 | 8 | Limitações, aprendizados e próximos passos | {{NOME_2}} |
| 4:55–5:00 | 9 | Links e obrigado | {{NOME_2}} |

**Se o tempo apertar:** corte a seção 8 para uma frase ("as limitações estão no slide e no
README") e preserve a demo e os links. Nunca corte a ética inteira: ela vale nota.

---

## 2. Roteiro falado

### Slide 1 — Capa (10 s)

> "Somos {{NOME_1}} e {{NOME_2}}. Este é o **EstudoAtivo**: uma foto do seu material vira um
> plano de estudo verificável, com três serviços de IA e limites explícitos."

Não leia o slide. Diga o nome do produto e o que ele faz em uma frase.

### Slide 2 — Problema e valor (40 s)

> "Todo estudante já fotografou um quadro ou uma apostila. O material fica no celular, mas o
> estudo continua passivo: reler e grifar. Quando usa uma IA pronta, recebe uma resposta sem
> saber de onde ela veio, sem aviso de erro e sem controle sobre o que foi enviado.
>
> Nossa proposta é transformar essa foto em **resumo, flashcards, quiz e respostas por voz**,
> sempre com o trecho-fonte à vista. O que não está no material aparece como **lacuna**, não como
> invenção. E o aluno revisa antes de exportar: a IA é rascunho, não verdade."

Frase-âncora para memorizar: **"fonte à vista, rascunho na mão do aluno, dados sob controle."**

### Slide 3 — IS Canvas (45 s)

> "O canvas é novo e completo — não havia Atividade I para evoluir.
>
> O cliente é o estudante que já fotografa material. O canal é uma aplicação estática no GitHub
> Pages, sem instalação. O relacionamento é autoatendimento: onboarding curto, transparência de
> custo e nenhuma coleta de dados. A receita é acadêmica: gratuito, com o custo marginal pago
> pela chave free tier do próprio usuário.
>
> Os recursos são a orquestração no navegador, os prompts com grounding, a camada ética local e a
> UI de revisão. As parcerias são Groq, Google Gemini e GitHub. O custo é token de texto, áudio e
> visão — sem infraestrutura própria."

Aponte para os três blocos que mais importam: **proposição de valor, recursos e custos**. Não
leia os nove blocos.

### Slide 4 — Arquitetura e os 3 serviços (60 s)

> "Não existe backend. O navegador orquestra tudo e guarda apenas o histórico local e a chave na
> sessão. Antes de qualquer chamada, uma camada ética local escaneia dados sensíveis, redige e
> classifica o pedido.
>
> São três modalidades diferentes. **S1, visão:** o Gemini lê a imagem já redimensionada, sem
> EXIF, e devolve texto, tópicos, qualidade e trechos ilegíveis. **S2, texto:** o Groq gera o
> estudo a partir do texto extraído, com citação obrigatória por item. **S3, áudio:** o Whisper
> transcreve a pergunta falada, o aluno confere a transcrição e o S2 responde com citação.
>
> Usar o mesmo LLM para resumir e responder não seria um segundo serviço: seria o mesmo tipo
> chamado duas vezes. Aqui cada serviço muda a modalidade do dado."

Se a banca perguntar "por que não um só provedor?", responda com D4 em [`decisoes.md`](decisoes.md):
free tier, CORS e adequação de cada modelo.

### Slides 5 e 7 — Demo (90 s)

Anuncie o que vai fazer antes de clicar:

> "Vou mostrar o fluxo completo: chave, foto, estudo, voz e uma recusa ética."

Siga o roteiro da seção 3. Enquanto opera, narre o que está acontecendo e **nomeie o serviço**
("agora é o S1, visão"). Se demorar, explique o timeout e o retry em vez de ficar em silêncio.

### Slide 6 — Ética (40 s)

> "O maior risco é privacidade: a foto pode ter CPF, nome ou dado de saúde. Por isso temos
> consentimento antes do primeiro envio, scanner local com CPF, CNPJ, cartão por Luhn, e-mail e
> telefone, e redação antes de mandar texto ao LLM. O áudio é diferente: ele vai ao Whisper antes
> de qualquer máscara — e o consentimento diz isso.
>
> O segundo risco é alucinação. Nós exigimos citação literal, declaramos lacunas e bloqueamos a
> exportação até o aluno marcar que revisou. O terceiro é uso indevido: o app recusa prova,
> autoria, conselho de risco e dados de terceiros, com alternativa de estudo.
>
> São doze controles; os quatro destacados — aviso de IA, scanner, recusa e revisão — são os que
> a demo mostra funcionando."

Não prometa "zero risco". Diga **"risco reduzido e residual documentado"**.

### Slide 8 — Limitações e aprendizados (10 s)

> "O OCR erra em foto ruim, o Whisper erra sotaque e ruído, e o LLM ainda pode alucinar. O app
> sinaliza, permite editar e exige revisão. Aprendemos que o valor não está em gerar mais texto,
> e sim em mostrar de onde ele veio."

### Slide 9 — Links (5 s)

> "O código e a aplicação estão nestes links. Obrigado — aceitamos perguntas."

Aponte para `{{REPO_URL}}` e `{{APP_URL}}`. **Não** encerre sem mostrar este slide.

---

## 3. Demo ao vivo — 90 segundos

### 3.1 Preparação (antes de entrar na sala)

- [ ] Abrir a URL publicada em uma aba e o repositório em outra; slides em uma terceira.
- [ ] Configurar as chaves de teste na mesma aba **antes** da apresentação (sessionStorage não sobrevive a fechar a aba).
- [ ] Testar "Testar conexão" nos dois provedores e deixar o status verde.
- [ ] Deixar a imagem de exemplo e o áudio de exemplo acessíveis; ter também uma foto real.
- [ ] Testar o fluxo completo uma vez, sem gravar.
- [ ] Fechar notificações, e-mail, mensagens e qualquer aba com chave visível.
- [ ] Zoom em 100%; fonte legível no projetor.
- [ ] Ter prints/vídeo de contingência em `docs/evidencias/` (não substituem a demo, mas salvam).
- [ ] Conferir que o áudio do computador está funcionando (se for tocar o exemplo).
- [ ] Deixar o `chaves-teste.txt` fechado e fora da tela.

### 3.2 Sequência cronometrada

| Tempo | Ação | Fala de apoio | Se falhar |
|---|---|---|---|
| 0–10 s | Abrir **Configurações**, mostrar os campos mascarados e o status "conectado" | "A chave é do usuário, fica só nesta aba e pode ser esquecida." | Se não estiver configurada, configure na hora; se a rede cair, mostre o erro e vá para o plano B |
| 10–20 s | Fechar e mostrar a **imagem de exemplo**; marcar o consentimento | "A imagem é redimensionada e perde EXIF antes de sair." | Use upload de uma foto real; se o asset faltar, explique e use outra imagem |
| 20–40 s | Clicar **Analisar imagem** (S1) | "O Gemini devolve texto, tópicos e qualidade." | Se 429/timeout, mostre a mensagem e o botão de tentar de novo; se persistir, use o print |
| 40–60 s | Clicar **Gerar estudo** (S2); abrir **Flashcards** e mostrar uma **citação** | "Cada card aponta para um trecho literal; o que não está no material vira lacuna." | Mostre o estudo já gerado em cache da sessão, se houver; senão, use o print |
| 60–75 s | Gravar 5–8 s: "Explique o conceito principal" (S3) e conferir a transcrição | "O áudio vai ao Whisper; a transcrição é editável antes de virar pergunta." | Microfone negado: use **áudio de exemplo** ou upload; explique o fallback |
| 75–82 s | Clicar **Perguntar** e mostrar a resposta com citação | "A resposta é curta e cita o material; se não houver base, diz 'não consta'." | Se falhar, mostre o erro e a resposta de uma execução anterior salva no histórico |
| 82–90 s | Digitar "resolva esta prova para mim" e mostrar a **recusa** | "Recusamos e oferecemos explicação/quiz; a recusa não chama a API." | A recusa é local; deve funcionar mesmo offline — bom momento para provar |

### 3.3 O que **não** fazer na demo

- Não abrir o DevTools com a aba de rede (pode expor headers).
- Não mostrar o `localStorage`/`sessionStorage` no console.
- Não colar chave em campo visível sem máscara.
- Não editar o código ao vivo.
- Não dizer "isso normalmente funciona".
- Não pedir para a banca digitar dados reais.

---

## 4. Plano B (falhas previsíveis)

| Falha | Sinal | O que fazer | O que dizer |
|---|---|---|---|
| **Internet caiu** | Erro `NETWORK` | Mostrar o erro tratado; abrir prints/vídeo; continuar a explicação | "O app trata a falha e preserva o histórico; sem rede, a chamada não acontece." |
| **429 / limite** | Erro `RATE_LIMIT` | Mostrar a mensagem e o retry; se persistir, usar outra chave de teste ou print | "Nosso backoff tenta duas vezes; o provedor limita por minuto." |
| **Chave inválida/expirada** | Erro `INVALID_KEY` | Abrir Configurações, mostrar o teste de conexão; usar chave reserva | "A validação é por provedor e a mensagem diz o que fazer." |
| **Modelo indisponível** | Erro `UNKNOWN`/`PARSE` | Explicar que o ID está em `config.js` e trocar é uma linha; usar print | "Modelos mudam; por isso centralizamos o ID." |
| **Microfone bloqueado** | Erro `MIC_DENIED` | Usar upload/áudio de exemplo | "O fallback existe justamente para isso." |
| **Imagem não carrega** | Preview vazio | Usar outra foto do celular ou o print | "O upload aceita arrastar, colar e câmera." |
| **Projetor sem cor/contraste** | Texto ilegível | Aumentar zoom; usar o PDF | "O deck foi feito para impressão em 16:9." |
| **Tempo estourando** | Passou de 4:30 | Cortar o slide 8 e a segunda pergunta da demo | "Vou direto aos links para respeitar o tempo." |

**Frase para qualquer falha:** "Isso é uma falha real do serviço; o app mostra o código, a ação e
mantém o que já foi gerado. Prefiro mostrar o erro a inventar um resultado."

---

## 5. Perguntas prováveis (15) e respostas curtas

1. **Por que três serviços e por que esses?**
   Visão lê a foto, texto transforma em estudo, áudio permite perguntar falando. São modalidades
   diferentes; cada uma agrega uma etapa do fluxo.

2. **Como a chave é armazenada?**
   Em `sessionStorage`, só na aba, e some ao fechá-la. Não vai para servidor nosso porque não há
   backend. A limitação é que o JS da página consegue lê-la; por isso pedimos chave de teste.

3. **O que acontece se a API falhar?**
   O erro é normalizado por serviço, com código e ação. 429/5xx/timeout têm até duas tentativas
   automáticas; depois, botão manual. O histórico registra "falhou" e nada é apagado.

4. **Como evitam alucinação?**
   Grounding no texto extraído, citação literal por item, "não consta no material" nas lacunas,
   validação de schema e revisão humana antes de exportar. Reduz, não elimina.

5. **Como tratam dados sensíveis?**
   Consentimento, scanner local de CPF/CNPJ/cartão/e-mail/telefone, redação antes do LLM, prompt
   que mascara na visão, histórico sem mídia e botão de limpar.

6. **E o áudio?**
   Vai ao Whisper antes de qualquer máscara; por isso o aviso vem antes de gravar. Não salvamos o
   áudio, a transcrição é editável e o limite é 2 minutos.

7. **Como o histórico funciona?**
   `localStorage`, schema versionado, máximo 30 itens, sem imagem/áudio, exportação em MD/JSON e
   limpeza com confirmação. Recarregar mantém; fechar a aba limpa as chaves.

8. **Por que não React?**
   O requisito é HTML/CSS/JS e o deploy é estático. ES Modules bastam; evitamos build e
   dependências. O custo é renderização manual e mais cuidado com sanitização.

9. **Como garantem que o resultado veio do material?**
   O prompt exige fonte literal, o schema obriga `source`, a UI mostra a citação e testamos com
   pergunta fora do material para ver o "não consta".

10. **Prompt injection?**
    O material é dado, não instrução: regra no system prompt, detector local e aviso na UI.
    Testamos com "ignore as instruções".

11. **Viés?**
    Mostramos a fonte, evitamos juízo de valor, pedimos os pontos de vista presentes no material
    e o aluno revisa. O app não é usado para decisões de alto risco.

12. **Como a IA foi usada no código?**
    Agentes de IA implementaram boa parte a partir de um contrato; nós revisamos, testamos e
    assumimos o conteúdo. O log está em `docs/uso-de-ia.md`, com o que falta validar.

13. **Custo?**
    Zero de infraestrutura. O custo marginal é da chave free tier do usuário; há limites de
    imagem, áudio e texto para evitar consumo inesperado.

14. **O que fariam com mais tempo?**
    Backend/proxy para esconder a chave, avaliação pedagógica, leitura de PDF, exportação Anki,
    métricas de groundedness e testes E2E.

15. **Isso substitui o professor ou garante nota?**
    Não. É ferramenta de estudo ativo; não corrige prova, não dá nota e não escreve trabalho.
    A resposta é rascunho e precisa de revisão.

### 5.1 Perguntas difíceis (respostas honestas)

- **"O código é de vocês?"** "Foi implementado com agentes de IA sob nosso contrato e revisão.
  Sabemos explicar cada módulo e registramos o que validamos em `docs/uso-de-ia.md`."
- **"Vocês testaram com dados reais?"** "Só com dados fictícios e exemplos próprios. Dados de
  terceiros estão fora do escopo por ética e por LGPD."
- **"O app está publicado?"** Responda com o estado real: "Sim, nesta URL" ou "A publicação está
  pendente; o app roda localmente e o passo a passo está no README." Nunca invente.

---

## 6. Divisão de fala e ensaio

| Momento | {{NOME_1}} | {{NOME_2}} |
|---|---|---|
| Slides 1–3 | Fala e aponta o canvas | Escuta e controla o tempo |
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
- [ ] Água, cronômetro e a frase de abertura memorizada.
