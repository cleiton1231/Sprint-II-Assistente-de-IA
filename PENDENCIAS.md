# PENDÊNCIAS — o que falta para a entrega

**Status do que já está pronto:** MVP em HTML/CSS/JS, 3 serviços de IA integrados, camada ética,
histórico local, testes unitários (65/65), testes de interface com APIs simuladas, IS Canvas,
mapa de riscos, README, roteiro de apresentação, deck de 9 slides e PDF de rascunho. O repositório
local já tem commits e a tag `v1.0.0`.

**O que falta depende de contas/credenciais suas e não pode ser feito por um agente:**

## 1. Criar o repositório e publicar (10 min)

1. Crie um repositório **público** no GitHub (ex.: `estudo-ativo`).
2. Envie o histórico local (o `.git` já está pronto):
   ```bash
   git remote add origin https://github.com/SEU_USUARIO/estudo-ativo.git
   git push -u origin main
   git push origin v1.0.0
   ```
3. No GitHub: **Settings → Pages → Deploy from a branch → main → / (root)**.
4. Aguarde a URL `https://SEU_USUARIO.github.io/estudo-ativo/` e teste em janela anônima.
5. Preencha os placeholders (nomes e URLs):
   ```bash
   node tools/personalizar.mjs \
     --nome1 "SEU NOME" --nome2 "NOME DO COLEGA" \
     --repo "https://github.com/SEU_USUARIO/estudo-ativo" \
     --app "https://SEU_USUARIO.github.io/estudo-ativo/"
   ```
6. Confira o README e o último slide; faça commit e push das alterações.

> Se a sua máquina não tiver `git`, instale-o ou faça o push por outra máquina. O histórico
> foi criado com `isomorphic-git` e é compatível com o Git normal.

## 2. Chaves de teste (10 min)

1. Crie uma chave na Groq (<https://console.groq.com/keys>) — texto + áudio.
2. Crie uma chave no Google AI Studio (<https://aistudio.google.com/apikey>) — visão.
3. Use free tier ou limite de gasto; **não use chave de produção**.
4. Copie `chaves-teste.txt.exemplo` para `chaves-teste.txt` e preencha.
   O arquivo já está no `.gitignore` e **não pode** ir para o GitHub.
5. Rode o teste real:
   ```bash
   node tools/smoke-api.mjs
   ```
   Se um modelo tiver sido descontinuado, escolha outro em `js/config.js` e teste de novo.

## 3. Teste ao vivo e prints reais (30 min)

1. Sirva localmente: `node tools/servir.mjs 8080` (ou `python3 -m http.server 8080`).
2. Abra `http://localhost:8080/`, configure as chaves, use **imagem de exemplo** e **áudio de
   exemplo** e confirme os três serviços.
3. Teste uma foto sua, uma pergunta fora do material (“não consta”) e uma recusa (“resolva a
   prova para mim”).
4. Teste chave inválida, 429/limite e rede desligada; confira as mensagens e o retry.
5. Salve **prints reais** em `assets/screenshots/reais/` com os nomes:
   `01-material.png`, `02-estudo.png`, `03-voz.png`, `06-historico.png`.
   **Sem chave visível.** Não use as capturas de `assets/screenshots/` (são de API simulada).
6. Gere o PDF final: `node tools/gerar-pdf.mjs`.
7. Rode `node --test` e o checklist T1–T20 de `docs/como-testar.md`; salve evidências em
   `docs/evidencias/`.

## 4. ZIP da entrega

Com o PDF final e o `chaves-teste.txt` real na raiz:

```bash
node tools/empacotar.mjs
```

O script confere se o PDF existe, se as chaves não são placeholders e cria
`entrega-sprint3.zip` com o código + slides + `chaves-teste.txt` na raiz. O ZIP é ignorado pelo
Git; não o commite.

## 5. Declaração de uso de IA

Abra `docs/uso-de-ia.md`, preencha os campos `{{...}}` (modelos, datas, o que foi validado em cada
fase), assine com os dois nomes e ajuste o que não for verdade. O README já resume a declaração.
Não declare “100% autoral”: o projeto foi construído com apoio de agentes de IA e precisa da
validação de vocês.

## 6. Antes de enviar

- [ ] `node --test` → 65/65.
- [ ] `node tools/e2e.mjs` e `node tools/e2e-erros.mjs` → passam (APIs simuladas).
- [ ] `node tools/verificar.mjs` → sem falhas (avisos de prints/chaves são esperados).
- [ ] URL pública testada em anônima, com chaves novas.
- [ ] 3 serviços funcionando: visão (Gemini), texto (Groq), áudio (Groq Whisper).
- [ ] Histórico persiste, exporta e limpa.
- [ ] Prints reais no PDF e nenhuma chave visível.
- [ ] `chaves-teste.txt` no ZIP, fora do Git.
- [ ] `docs/slides.pdf` com 9 páginas e URLs no último slide.
- [ ] Nomes dos dois integrantes nos slides e no README.
- [ ] Ensaio da demo em ≤ 5 min, com plano B para falha de rede.
- [ ] Revogar as chaves depois da divulgação da nota.
