# Prints reais para os slides

Salve aqui as capturas **da aplicação publicada**, com as três chamadas de IA concluídas e
**sem nenhuma chave visível**, usando exatamente estes nomes:

- `01-material.png` — imagem enviada, consentimento marcado e análise concluída;
- `02-estudo.png` — resumo/estudo gerado com citações;
- `03-voz.png` — transcrição editável e resposta com fonte;
- `06-historico.png` — histórico com status + painel de transparência.

As capturas em `assets/screenshots/` (fora de `reais/`) foram geradas por `tools/e2e.mjs` com
**APIs simuladas**. Elas servem para testar a interface e **não devem** ser apresentadas como
resultado real de IA. Depois de salvar os prints reais, rode:

```bash
node tools/gerar-pdf.mjs
```
