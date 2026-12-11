# Código — TextAI (MVP web)

Aplicação estática em HTML, CSS e JavaScript puro (ES modules), sem dependências nem etapa de build.

- **Executar localmente:** nesta pasta, `python3 -m http.server 8000` e abra `http://localhost:8000` (não use `file://`).
- **Chave de API:** digitada pelo usuário na tela (Google AI Studio → Get API key). Nenhuma chave fica no código; `chaves-teste.txt` está no `.gitignore`.
- **Serviços de IA (Google Gemini REST):** OCR em `js/services/vision.js`, áudio (ditado e leitura em voz) em `js/services/audio.js`, análise e reescrita em `js/services/llm.js`; cliente comum e tratamento de erros em `js/gemini.js`.
- **Publicação:** `.github/workflows/pages.yml` publica esta pasta no GitHub Pages.

Documentação completa no [README principal](../README.md).
