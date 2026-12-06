> **Nota:** este contrato fixou as interfaces do primeiro protótipo (EstudoAtivo). No EcoMail
> Triagem, os serviços foram renomeados para `generateTriage` e `applyInstruction` e o schema
> ganhou `intent`, `senderTone`, `urgency`, `risks` e `draftReply`. As assinaturas atuais estão no
> `README.md` e em `docs/sprint3-spec.md`.

# Contrato técnico (não alterar sem combinar)

Este arquivo fixa as interfaces entre os módulos. Leia junto com `AGENTS.md`.
Objetivo: permitir que a UI e os serviços sejam implementados em paralelo sem retrabalho.

## Arquivos e donos

| Área | Arquivos |
|---|---|
| UI/core | `index.html`, `css/styles.css`, `js/app.js`, `js/ui.js`, `js/store.js`, `js/ethics.js` |
| Serviços | `js/config.js`, `js/utils.js`, `js/prompts.js`, `js/services/*.js`, `tests/*.test.js`, `tools/smoke-api.mjs` |
| Docs | `README.md`, `docs/*.md`, `slides/*`, `.gitignore`, `LICENSE` |

`js/config.js` já existe e **não deve ter o formato quebrado**.

## Serviços — assinaturas exatas

```js
// js/services/vision.js
export async function analyzeImage({ file, apiKey, signal }) => {
  text,        // string
  topics,      // string[]
  quality,     // 'alta' | 'media' | 'baixa'
  illegible,   // string[]
  sensitive,   // boolean
  warnings,    // string[]
  raw          // resposta bruta para depuração segura
}

// js/services/text.js
export async function generateTriage({ material, tone, apiKey, signal }) => {
  summary, intent, intentEvidence, senderTone, toneEvidence, urgency, urgencyReason,
  topics: [{ title, explanation, source }],
  flashcards: [{ question, answer, source }],   // ações recomendadas
  glossary: [{ term, definition }],             // dados extraídos
  gaps: string[], risks: [{ type, description, evidence, severity }],
  draftReply: string, warnings: string[]
}

// Ajusta o rascunho atual conforme a instrução (digitada ou transcrita do áudio).
export async function applyInstruction({ material, draftReply, question, tone, apiKey, signal }) => {
  draftReply, citation, grounded, gaps: string[], warnings: string[]
}

// js/services/audio.js
export async function transcribeAudio({ blob, apiKey, signal }) => {
  text, language, durationSec, warnings
}

// js/services/http.js
export class ServiceError extends Error { /* ... */ }
export async function fetchJSON(url, options) // usado pelos serviços
export async function testProvider({ provider, apiKey, signal }) // { ok, count }
```

Todos lançam `ServiceError` (de `js/services/http.js`) com:
`{ service, code, message, retryable, retryAfterMs, cause }`.
Códigos: `NO_KEY`, `INVALID_KEY`, `RATE_LIMIT`, `TIMEOUT`, `NETWORK`, `PAYLOAD`, `SAFETY`,
`EMPTY`, `PARSE`, `MIC_DENIED`, `UNSUPPORTED`, `UNKNOWN`.

## `js/utils.js` — exports esperados

```js
export function downscaleImage(file, { maxSide, quality }) // Promise<{ blob, dataUrl, width, height }>
export function blobToBase64(blob) // Promise<string> (sem prefixo data:)
export function safeJsonParse(text) // { ok, value, error }
export function validateTriage(value) // { ok, value, errors[] }
export function formatBytes(bytes) // string
export function formatDuration(seconds) // "mm:ss"
export function download(filename, content, mime) // void
export function escapeHtml(text) // string
export function clampText(text, max) // string
```

## `js/store.js` — exports esperados

```js
export const keys = { get(), set({groq, gemini}), clear(), has(provider), mask(value) }
export const consent = { get(), set(), clear() }
export const history = { list(), add(entry), remove(id), clear(), update(id, patch) }
export const audit = { list(), add(entry), clear() }
export const onboarding = { seen(), markSeen() }
```

- Chaves: **sessionStorage**, nunca localStorage.
- Histórico/auditoria: localStorage, no máximo `CONFIG.limits.historyMax` itens.
- Chaves nunca entram no histórico/auditoria/log.
- Tratar `QuotaExceededError` sem quebrar a UI.

## `js/ethics.js` — exports esperados

```js
export function scanSensitive(text) // { found: boolean, types: string[], matches: [{type, value, index}] }
export function redact(text) // string com [CPF], [EMAIL], [TELEFONE], etc.
export function classifyRequest(text) // { category: null|'PROVA'|'AUTORIA'|'RISCO'|'TERCEIROS'|'ILEGAL', reason, alternative }
export function injectionHint(text) // { found: boolean, matches: string[] }
export const REFUSALS // mapa categoria -> { title, message, alternative }
```

Regras: puras, determinísticas, sem rede, testáveis em Node.

## UI — comportamento mínimo

- `index.html` carrega `js/app.js` como `type="module"` e tem CSP compatível.
- Botões com `id` estável; estados `aria-live`; foco visível; sem `innerHTML` com saída de modelo.
- Configurações: campos `#key-groq`, `#key-gemini`, botões testar/salvar/esquecer.
- Fluxo: `#file-input`, `#use-example-image`, `#analyze-btn`, `#generate-btn`,
  `#record-btn`, `#audio-upload`, `#use-example-audio`, `#ask-btn`.
- Histórico: `#history-list`, `#clear-history`, `#export-history`.
- Ética: `#ai-disclaimer`, `#consent-check`, `#review-check`, `#transparency-panel`.
- Erros por serviço em `#status-vision`, `#status-text`, `#status-audio` com retry.

## Assets

- `assets/exemplos/email-exemplo.png` (print de e-mail fictício, sem dados reais).
- `assets/exemplos/instrucao-exemplo.mp3` (instrução curta em PT-BR, sem terceiros).
- Se um asset faltar, a UI mostra mensagem e continua funcionando com upload.
