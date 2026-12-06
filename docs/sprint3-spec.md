# Sprint 3 — EcoMail Triagem (spec de adaptação)

## Contexto anterior

- **Sprint I (EcoMail):** app no-code que lê o texto de um e-mail, classifica intenção/tom/urgência,
  resume e gera um rascunho de resposta no tom escolhido, sem inventar dados (usa `[completar]`).
- **Sprint II:** página HTML/JS que responde dúvidas **sobre o projeto EcoMail** com um LLM
  (Gemini/Gemma, fallback OpenAI/Groq), com painel de métricas (tokens, palavras, frases,
  termos-chave, diversidade lexical, Flesch).
- Repositório: <https://github.com/cleiton1231/Sprint-II-Assistente-de-IA>
- Autor declarado no Sprint II: Vitor Mazzonetto. Trabalho individual.

## Produto Sprint III: EcoMail Triagem

**Proposição de valor:** transformar um e-mail recebido (texto ou print) em uma triagem acionável
e um rascunho de resposta no tom escolhido — com fonte, dados faltantes marcados como
`[completar]`, riscos sinalizados e revisão humana obrigatória antes de copiar/enviar.

**Evolução:** Sprint I classificava/gerava com um LLM; Sprint II respondia dúvidas sobre o projeto;
Sprint III opera sobre um e-mail real e integra **3 serviços de IA de tipos diferentes**:
visão (print → texto), texto (triagem + rascunho) e áudio (instrução por voz).

## Fluxo

1. Entrada: colar texto do e-mail **ou** enviar print/foto (Gemini) **ou** usar exemplo.
2. Conteúdo editável: assunto, remetente e corpo (a visão preenche; o usuário corrige).
3. Escolher tom da resposta: formal, direto, empático.
4. **Texto (Groq):** gerar triagem + rascunho de resposta.
5. **Áudio (Groq Whisper):** gravar uma instrução/pergunta ("responda informando que o reembolso
   sai em 5 dias úteis"), transcrever, revisar e pedir uma resposta/ajuste.
6. Revisar, copiar/exportar; nunca enviar automaticamente.
7. Histórico local com status, exportação e limpeza.

## Schema da triagem (texto)

```json
{
  "summary": "resumo em 1–2 frases",
  "intent": "pedido|cobranca|reclamacao|informacao|outro",
  "intentEvidence": "trecho literal",
  "senderTone": "neutro|cordial|impaciente|agressivo|urgente",
  "toneEvidence": "trecho literal",
  "urgency": "baixa|media|alta",
  "urgencyReason": "justificativa curta",
  "topics": [{"title": "...", "explanation": "...", "source": "trecho literal"}],
  "flashcards": [{"question": "ação", "answer": "detalhe", "source": "trecho literal"}],
  "glossary": [{"term": "dado extraído", "definition": "valor/observação"}],
  "gaps": ["dado ausente que deve virar [completar]"],
  "risks": [{"type": "phishing|dados_sensiveis|juridico|outro", "description": "...", "evidence": "trecho", "severity": "baixa|media|alta"}],
  "draftReply": "rascunho no tom escolhido, com [completar] onde faltar dado",
  "warnings": ["..."]
}
```

O código atual usa `summary`, `topics`, `flashcards`, `glossary`, `gaps`, `warnings`; os campos
`intent`, `senderTone`, `urgency`, `risks` e `draftReply` são novos. O campo `quiz` do protótipo
anterior foi removido (se vier do modelo, é ignorado).

## Ética específica de e-mail

- Dados sensíveis: CPF, CNPJ, cartão, e-mail, telefone, CEP, RG, matrícula, saúde, **senha,
  token, dados bancários**.
- Riscos: phishing, impersonação, spam, envio automático sem revisão, conselho jurídico/
  financeiro, dados de terceiros, prompt injection no corpo do e-mail.
- Controles: consentimento, scanner/redação, aviso de IA, citações, `[completar]`, revisão
  humana antes de copiar/exportar, log de transparência, histórico limpo.
- A triagem pode **sinalizar** phishing no e-mail recebido; o assistente **recusa** ajudar o
  usuário a criar phishing/impersonação/spam ou a enviar sem revisão.
- Não classificar o texto do e-mail recebido como "pedido indevido"; a recusa vale para a
  instrução do usuário.

## Arquivos

- Código: `index.html`, `css/styles.css`, `js/app.js`, `js/ui.js`, `js/store.js`, `js/ethics.js`,
  `js/prompts.js`, `js/utils.js`, `js/services/*`, `tests/*`, `tools/*`.
- Docs: `README.md`, `docs/*.md` (exceto `contrato-tecnico.md`), `slides/*`, `docs/slides.pdf`.
- Assets: `assets/exemplos/email-exemplo.png`, `assets/exemplos/instrucao-exemplo.mp3`.

## O que o aluno ainda precisa fazer

- Criar o repositório GitHub e publicar no Pages.
- Criar as chaves de teste e colocar em `chaves-teste.txt`.
- Testar com APIs reais, tirar 4 prints reais e regerar o PDF.
- Preencher nomes/URLs, `docs/uso-de-ia.md` e o ZIP.
