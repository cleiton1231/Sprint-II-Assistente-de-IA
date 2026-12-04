# Prints reais para os slides

Salve aqui as capturas **da aplicação publicada**, com as três chamadas de IA concluídas e
**sem nenhuma chave visível**, usando exatamente estes nomes:

- `01-email.png` — e-mail colado ou print enviado, consentimento marcado e conteúdo extraído;
- `02-triagem.png` — triagem e rascunho de resposta com citações;
- `03-voz.png` — instrução transcrita e resposta ajustada com fonte;
- `04-historico.png` — histórico com status + painel de transparência.

As capturas em `assets/screenshots/` (fora de `reais/`) foram geradas por `tools/e2e.mjs` com
**APIs simuladas**. Elas servem para testar a interface e **não devem** ser apresentadas como
resultado real de IA. Depois de salvar os prints reais, rode:

```bash
node tools/gerar-pdf.mjs
```
