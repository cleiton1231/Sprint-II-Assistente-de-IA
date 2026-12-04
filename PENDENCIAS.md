# PENDÊNCIAS — EcoMail Triagem (Sprint 3)

## O que já está feito

- MVP EcoMail Triagem em HTML/CSS/JS: texto colado **ou** print, visão (Gemini), triagem +
  rascunho (Groq), instrução por voz (Groq Whisper), tom formal/direto/empático.
- Histórico local, exportação, cópia do rascunho, erros por serviço, retry e log de transparência.
- Ética: consentimento, scanner/redação de dados sensíveis, recusas de phishing/impersonação/
  spam/envio automático, revisão humana e aviso de IA.
- IS Canvas com evolução Sprint I → II → III, riscos éticos, README, roteiro, slides de 9 páginas
  e PDF de rascunho.
- Testes: `node --test` **69/69**; e2e com APIs simuladas; 401/429/reload/exportação bloqueada.
- Git local com commits e tag `v3.0.0`.
- **Backup remoto:** branch `sprint-3` e tag `v3.0.0` no repositório
  `cleiton1231/Sprint-II-Assistente-de-IA` (o `main` do Sprint II não foi alterado).

## O que falta (você precisa fazer)

### 1. Repositório dedicado (5 min)

O SSH autentica como `cleiton1231`, mas **o GitHub não cria repositório por SSH**. Crie um
repositório **vazio** chamado `EcoMail-Sprint-3` em <https://github.com/new> e rode:

```bash
git remote add sprint3 git@github.com:cleiton1231/EcoMail-Sprint-3.git
git push sprint3 sprint-3:main
git push sprint3 v3.0.0
```

Alternativa: use o próprio branch já publicado
<https://github.com/cleiton1231/Sprint-II-Assistente-de-IA/tree/sprint-3> e configure o Pages
para o branch `sprint-3`. O ideal para a entrega é o repositório dedicado.

### 2. Publicar no GitHub Pages (3 min)

No repositório novo: **Settings → Pages → Deploy from a branch → main → / (root)**.
Teste a URL em janela anônima: `https://SEU_USUARIO.github.io/EcoMail-Sprint-3/`.

### 3. Chaves de teste (10 min)

1. Groq: <https://console.groq.com/keys> (texto + áudio).
2. Google AI Studio: <https://aistudio.google.com/apikey> (visão).
3. Copie `chaves-teste.txt.exemplo` para `chaves-teste.txt` e preencha.
4. Rode `node tools/smoke-api.mjs` e confirme os modelos.
5. Se um modelo mudou, ajuste `js/config.js` e teste de novo.

**Nunca** commite `chaves-teste.txt`; ele já está no `.gitignore` e vai **só no ZIP**.

### 4. Teste real e prints (30 min)

1. `node tools/servir.mjs 8080` e abra `http://localhost:8080/`.
2. Use o **print de exemplo** e o **áudio de exemplo**, depois teste um e-mail seu.
3. Teste: pergunta fora do e-mail, phishing, CPF, chave inválida, 429 e rede desligada.
4. Salve **prints reais** em `assets/screenshots/reais/`:
   `01-email.png`, `02-triagem.png`, `03-voz.png`, `04-historico.png`.
   Sem chave visível. **Não** use as capturas de `assets/screenshots/` (API simulada).
5. Rode `node tools/gerar-pdf.mjs` e confira 9 páginas.

### 5. Personalizar e empacotar (10 min)

```bash
node tools/personalizar.mjs \
  --nome1 "SEU NOME" --nome2 "NOME DO COLEGA" \
  --repo "https://github.com/SEU_USUARIO/EcoMail-Sprint-3" \
  --app "https://SEU_USUARIO.github.io/EcoMail-Sprint-3/"

node tools/gerar-pdf.mjs
node tools/empacotar.mjs
```

O `empacotar.mjs` exige o PDF e o `chaves-teste.txt` real; ele coloca as chaves **apenas no ZIP**.

### 6. Declaração de uso de IA

Preencha `docs/uso-de-ia.md` (datas, modelos, o que foi validado/ajustado), confira o README e
assine com os dois nomes. Não declare “100% autoral”: o projeto foi construído com apoio de
agentes de IA e precisa da validação de vocês.

## Checklist final

- [ ] Repositório dedicado criado e `main` com o código.
- [ ] Pages publicado e testado em anônimo.
- [ ] `node --test` → 69/69.
- [ ] `node tools/e2e.mjs` e `node tools/e2e-erros.mjs` → passam (simulados).
- [ ] 3 serviços testados com chaves reais.
- [ ] Prints reais no PDF, sem chave visível.
- [ ] `chaves-teste.txt` no ZIP, fora do Git.
- [ ] Nomes e URLs nos slides/README.
- [ ] `docs/uso-de-ia.md` preenchido.
- [ ] Ensaio de 5 min e plano B para a demo.
- [ ] Revogar as chaves depois da nota.
