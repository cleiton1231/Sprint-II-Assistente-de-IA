# IS Canvas — EcoMail Triagem

**Sprint 3 (TI2) · MVP de sistema inteligente com três serviços de IA**
**Integrante:** Vitor Mazzonetto (trabalho individual)
**Última atualização:** 2026-12-04
**Documentos relacionados:** [`README.md`](../README.md) · [`riscos-eticos.md`](riscos-eticos.md) · [`decisoes.md`](decisoes.md) · [`sprint3-spec.md`](sprint3-spec.md)

> Este canvas **evolui** um trabalho que já existe. A Sprint I criou o EcoMail (app no-code de
> triagem de e-mail); a Sprint II criou um assistente que respondia dúvidas sobre o projeto. A
> Sprint III transforma a triagem em uma aplicação web com três modalidades de IA. Não há dados
> de desempenho inventados: onde não houve medição, a coluna diz “a medir”.

---

## 0. Resumo em uma página

| Bloco | Síntese |
|---|---|
| **Proposição de valor** | Transformar um e-mail recebido (texto ou print) em uma triagem acionável e um rascunho de resposta no tom escolhido, com fonte, riscos sinalizados, `[completar]` no que falta e revisão humana antes de copiar. |
| **Segmentos de clientes** | Profissionais autônomos, pequenos negócios, equipes de atendimento e pessoas que recebem muitos e-mails e precisam responder com cuidado. |
| **Canais** | Aplicação web estática no GitHub Pages, sem instalação e compartilhável por link. |
| **Relacionamento** | Autoatendimento com onboarding curto, transparência de custos/limites e nenhuma coleta de dados pelo projeto. |
| **Fontes de receita** | Projeto acadêmico gratuito; custo marginal pago pelo usuário via chave própria em free tier. |
| **Recursos principais** | Orquestração client-side, prompts de triagem com evidência, camada ética local, UI de revisão e histórico local. |
| **Atividades principais** | Ingestão de texto/print, extração por visão, triagem por texto, transcrição de instrução, aplicação da instrução, revisão humana e tratamento de erros. |
| **Parcerias principais** | Groq (texto e áudio), Google Gemini (visão) e GitHub (hospedagem). |
| **Estrutura de custos** | Tokens de texto/áudio e chamadas de visão; sem infraestrutura própria; custo próximo de zero no free tier. |

**Aposta central:** classificar e-mail com IA é commodity. O diferencial é entregar uma triagem
**conferível e segura para o contexto de e-mail** — com evidência do trecho, risco de phishing
sinalizado, dados sensíveis mascarados, nenhum envio automático e revisão humana obrigatória.

---

## 1. Evolução Sprint I → Sprint II → Sprint III

### 1.1 O que existia

| Sprint | Produto | O que fazia | Tipo de IA | Limite |
|---|---|---|---|---|
| **I** | **EcoMail** (app no-code) | Lia o texto de um e-mail, classificava intenção/tom/urgência, resumia e gerava um rascunho de resposta no tom escolhido, sem inventar dados (usava `[completar]`) | Um LLM de texto | Dependia de colar o texto; não lia print nem voz; sem camada ética explícita |
| **II** | **Assistente do EcoMail** (página HTML/JS) | Respondia dúvidas **sobre o projeto EcoMail** com um LLM e exibia um painel de métricas (tokens, palavras, frases, termos-chave, diversidade lexical, Flesch) | Um LLM com fallback entre modelos | Não operava sobre um e-mail real; era um assistente sobre o projeto |
| **III** | **EcoMail Triagem** (esta sprint) | Lê texto ou print de um e-mail, faz triagem, sinaliza riscos, gera rascunho e aceita instrução por voz | **Visão + texto + áudio** | Ainda exige revisão humana; não acessa caixa de entrada e não envia |

A Sprint II foi registrada no repositório de origem como trabalho individual. Na Sprint III, os
nomes dos integrantes são os placeholders `{{NOME_1}}` e `{{NOME_2}}`; não atribua autoria da
Sprint II a quem não a fez.

### 1.2 O que mudou, dimensão por dimensão

| Dimensão | Antes (Sprint I/II) | Depois (Sprint III) | Por que importa |
|---|---|---|---|
| **Proposição de valor** | “Classificar e responder e-mail” / “responder dúvidas sobre o projeto” | “Triagem acionável e rascunho verificável, com riscos e revisão” | Sai da geração de texto para uma decisão operacional segura |
| **Entrada** | Texto colado | Texto colado **ou** print/foto **ou** instrução falada | O e-mail real chega como print no celular e a instrução é mais rápida falada |
| **Saída** | Classificação + resumo + rascunho | Triagem estruturada + riscos + lacunas + rascunho + ajuste por instrução | O usuário vê o que fazer, o que falta e o que é perigoso |
| **Serviços de IA** | 1 tipo (texto) | **3 tipos** (visão, texto, áudio) integrados no fluxo | Cumpre o requisito e cobre modalidades distintas |
| **Riscos** | Alucinação e dados no texto | + phishing, impersonação, spam, envio automático, senhas/tokens, prompt injection | O domínio de e-mail tem riscos próprios |
| **Controles** | Rascunho e `[completar]` | Scanner/redação, recusas, consentimento, revisão, log, sem envio | Ética deixa de ser texto e vira interface |
| **Canal** | No-code / página única | Web estática com histórico e exportação | Publicável e demonstrável sem backend |

### 1.3 O que **não** mudou (continuidade)

- O produto continua focado em **triagem e resposta**, não em marketing ou disparo em massa.
- O rascunho continua sendo **rascunho**: nada é enviado sem revisão.
- Dados ausentes continuam marcados como `[completar]`, não inventados.
- O projeto continua **sem backend**, com chave do usuário e histórico local.

---

## 2. Proposição de valor

### 2.1 Frase de valor

> **“Transforme um e-mail recebido em uma triagem acionável e um rascunho de resposta no seu tom —
> com o trecho que sustenta cada classificação, riscos de phishing sinalizados, dados sensíveis
> protegidos e nenhum envio sem a sua revisão.”**

### 2.2 Problema que resolve

| Dor observada | Consequência hoje | Como o EcoMail Triagem responde |
|---|---|---|
| A caixa de entrada mistura pedido, cobrança, reclamação e informação | O usuário gasta tempo decidindo o que é cada mensagem e qual é a urgência | Triagem com intenção, tom do remetente e urgência, cada um com trecho de evidência |
| Responder bem exige lembrar contexto e escolher tom | Respostas apressadas, ríspidas ou incompletas | Rascunho no tom escolhido (formal, direto, empático), editável |
| O e-mail pode ser phishing ou conter dados sensíveis | Risco de clicar em link falso, vazar CPF/senha ou responder a golpe | Sinalização de risco, scanner local, redação e aviso explícito |
| Ferramentas de IA inventam prazos, valores e compromissos | O usuário envia uma promessa que a empresa não pode cumprir | `[completar]` obrigatório, citação e lacunas; nada de prazo/valor sem base |
| Ferramentas prontas enviam sozinhas | Resposta errada em nome do usuário, sem chance de corrigir | O app **não envia**: só copia/exporta após revisão |
| Chaves de API são um obstáculo em projeto estático | Sem backend, não há como esconder segredo no servidor | Chave do usuário, só na sessão, com aviso para usar chave de teste |

### 2.3 Diferenciais defensáveis no MVP

1. **Evidência por classificação:** intenção, tom e urgência vêm com trecho literal; tópicos e riscos também.
2. **Risco de e-mail em primeiro plano:** phishing, dados sensíveis, senha/token e dados bancários são sinalizados antes de gerar resposta.
3. **Humano no loop:** rascunho rotulado, `[completar]` visível, cópia/exportação só após “revisei”.
4. **Sem envio automático:** a ausência de envio é uma decisão de produto, não uma limitação escondida.
5. **Privacidade por arquitetura:** sem backend, sem conta, sem analytics; chaves em `sessionStorage` e histórico sem mídia.
6. **Erros honestos:** status “falhou” com código e ação, em vez de resposta inventada ou tela quebrada.

### 2.4 O que a proposta **não** promete

- Não garante que um e-mail seja legítimo: a triagem não valida cabeçalhos, domínio, anexos ou reputação.
- Não substitui antivírus, filtro de spam, profissional de segurança, jurídico ou financeiro.
- Não envia, não agenda, não acessa IMAP/Gmail e não faz resposta automática.
- Não garante OCR perfeito, transcrição perfeita ou rascunho ideal.
- Não oferece login, sincronização entre dispositivos ou armazenamento em nuvem.

---

## 3. Segmentos de clientes

| Segmento | Perfil | Trabalho a realizar | Por que adotaria | Risco/atrito |
|---|---|---|---|---|
| **Primário — profissional autônomo** | Recebe pedidos, cobranças e reclamações; responde pelo celular | Entender rápido o que o cliente quer e responder no tom certo | Triagem + rascunho + `[completar]` economizam tempo | Precisa criar chave gratuita; desconfiança de “mais um chatbot” |
| **Secundário — pequeno negócio / suporte** | Uma ou duas pessoas cuidando do e-mail comercial | Padronizar respostas sem perder o tom | Evidência e riscos ajudam a não prometer o que não pode | Volume alto pode esbarrar no free tier |
| **Terciário — pessoa física** | Recebe mensagens pessoais e de serviços | Decidir se é golpe, cobrança ou informação | Alerta de phishing e dados sensíveis | Letramento técnico varia; chave exige configuração |
| **Fora do alvo** | Times de segurança, bancos, escritórios jurídicos | Decisão de alto risco ou envio em massa | — | O produto recusa automação de envio e orientação de risco |

**Persona de referência (ilustrativa, sem dados reais):** “Rafael, 34 anos, tem uma pequena
assessoria. Recebe pedidos, cobranças e reclamações no mesmo e-mail. Responde pelo celular entre
reuniões e já quase caiu em um golpe de ‘atualização de dados bancários’. Quer uma triagem rápida,
um rascunho educado e um alerta quando algo parecer perigoso.”

---

## 4. Canais

| Canal | Como funciona | Papel no MVP |
|---|---|---|
| **Aplicação web estática (GitHub Pages)** | URL pública, sem instalação, desktop e mobile | Canal principal e único obrigatório |
| **Link direto / QR code na apresentação** | Compartilhamento da URL do projeto | Aquisição em contexto acadêmico |
| **Repositório público** | Código, README, documentação e evidências | Transparência e avaliação |
| **Demonstração ao vivo** | Roteiro de 5 minutos com os três serviços | Prova de valor para a banca |

**Fora do MVP:** loja de aplicativos, extensão de navegador, integração com Gmail/Outlook,
e-mail marketing, redes sociais pagas.

---

## 5. Relacionamento com clientes

| Dimensão | Decisão | Evidência no produto |
|---|---|---|
| **Onboarding** | Modal de primeira visita explica o que o app faz, os três serviços, o uso das chaves e o aviso de IA | Flag em `sessionStorage`; botão “Entendi” |
| **Expectativa** | O app declara limites antes de o usuário enviar dados | Tela “Como funciona”, aviso permanente, consentimento |
| **Suporte** | Autoatendimento: mensagens de erro específicas + ação de recuperação | Mapa `código → mensagem → ação` |
| **Controle** | O usuário pode esquecer chaves, limpar histórico e apagar a sessão | Botões “Esquecer chaves” e “Limpar histórico” com confirmação |
| **Transparência** | Painel mostra o que foi enviado, para qual serviço, quando e com qual status | Auditoria local sem conteúdo |
| **Tom** | Profissional, direto e sem promessa de “resposta perfeita” | Textos de recusa com alternativa legítima |

Não há cadastro, e-mail, newsletter ou contato comercial: o relacionamento é inteiramente
autoatendido e mediado pela interface.

---

## 6. Fontes de receita

| Item | Situação |
|---|---|
| **Modelo** | Projeto acadêmico **gratuito**, sem cobrança |
| **Custo marginal** | Pago pelo próprio usuário por meio da chave de API dele, no free tier ou com limite de gasto |
| **Receita do projeto** | Nenhuma nesta sprint |
| **Sustentabilidade** | Free tier dos provedores + hospedagem estática gratuita |
| **Transparência de custo** | README e tela “Como funciona” explicam que o consumo é da chave do usuário |

**Hipóteses futuras (não implementadas):** versão para equipes com proxy de chaves, plano com
histórico compartilhado, integração com help desk. Nada disso faz parte do MVP.

---

## 7. Recursos principais

| Recurso | Descrição | Onde vive |
|---|---|---|
| **Orquestração client-side** | Máquina de estados que encadeia ética → visão → texto → áudio, com cancelamento e retry | `js/app.js` |
| **Prompts com evidência** | Instruções que exigem trecho literal, `[completar]` e recusa de escopo | `js/prompts.js` |
| **Camada ética local** | Scanner de dados sensíveis, redação, classificação de escopo, detector de injection | `js/ethics.js` |
| **Adaptadores de serviço** | Interface comum de I/O e erros normalizados; troca de provedor sem mexer na UI | `js/services/*.js` |
| **UI de revisão** | Texto extraído editável, transcrição editável, cards de triagem, rascunho editável, checklist | `js/ui.js`, `index.html` |
| **Histórico e auditoria locais** | Persistência versionada, exportação e limpeza | `js/store.js` |
| **Exemplos prontos** | Print de e-mail fictício e áudio de instrução para testar sem dados reais | `assets/exemplos/` |
| **Documentação e evidências** | Canvas, riscos, decisões, roteiro e prints | `docs/` |

**Recursos que o projeto deliberadamente não tem:** backend, banco de dados, CDN, framework,
sistema de login, integração de caixa de entrada e telemetria.

---

## 8. Atividades principais

```text
[1] Entrada             → colar texto, enviar print/foto ou usar exemplo
[2] Pré-processamento   → redimensionar, remover EXIF, validar tamanho
[3] Ética pré-envio     → consentimento, scanner, redação, classificação da instrução
[4] S1 Visão (opcional) → print → assunto, remetente, corpo, qualidade, ilegíveis
[5] Revisão do conteúdo → usuário corrige assunto/remetente/corpo
[6] Escolha do tom      → formal, direto ou empático
[7] S2 Texto            → triagem (intenção, tom, urgência, riscos, lacunas) + rascunho
[8] Revisão humana      → conferir evidências, riscos, `[completar]`, editar
[9] S3 Áudio            → gravar instrução → transcrever → editar
[10] S2 Instrução       → aplicar a instrução ao rascunho (nova chamada de texto)
[11] Saída              → copiar/exportar Markdown ou JSON, sem envio automático
[12] Registro           → histórico com status e painel de transparência
```

### 8.1 Sequência crítica (caminho feliz)

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuário
  participant UI as Interface
  participant E as Camada ética
  participant V as Gemini visão
  participant T as Groq texto
  participant W as Groq Whisper
  U->>UI: cola e-mail ou envia print + consentimento
  UI->>E: escaneia/redige dados sensíveis e classifica a instrução
  E-->>UI: conteúdo aprovado ou alerta
  alt print
    UI->>V: imagem redimensionada + prompt
    V-->>UI: assunto, remetente, corpo, qualidade, riscos
  end
  U->>UI: corrige o conteúdo e escolhe o tom
  UI->>T: e-mail + tom + prompt de triagem
  T-->>UI: intenção, tom, urgência, riscos, lacunas, rascunho
  U->>UI: revisa a triagem e o rascunho
  U->>UI: grava instrução ("responda informando o prazo...")
  UI->>W: áudio
  W-->>UI: transcrição editável
  UI->>T: instrução + e-mail + rascunho
  T-->>UI: rascunho ajustado com citações e lacunas
  U->>UI: marca "revisei" e copia/exporta
```

### 8.2 Tratamento de falhas como atividade de produto

- Erro em um serviço **não apaga** o que já foi gerado.
- 429/5xx/timeout têm até duas retentativas automáticas com 1 s e 3 s; depois, botão manual.
- Cada erro tem código, mensagem em português e ação (tentar de novo, abrir configurações,
  trocar arquivo).
- Recusa de escopo é registrada como `recusado`, não como falha.
- Falha de visão não impede o fluxo por texto: o usuário pode colar o e-mail manualmente.

---

## 9. Parcerias principais

| Parceiro | Papel | Dependência | Mitigação |
|---|---|---|---|
| **Groq** | LLM de texto (S2) e transcrição Whisper (S3) | Disponibilidade, limites de taxa, mudança de modelo | IDs em `config.js`; retry; mensagens específicas; adaptador permite trocar provedor |
| **Google Gemini** | Visão (S1) | Disponibilidade, limites, política de conteúdo | Timeout maior; downscale; fallback de erro claro; modelo centralizado |
| **GitHub** | Hospedagem estática (Pages) e repositório | Indisponibilidade do Pages | Rodar localmente com `python3 -m http.server`; prints/vídeo de contingência |
| **Navegador do usuário** | Execução de todo o app | Suporte a ES Modules, `MediaRecorder`, `fetch` | Fallback de upload de áudio; mensagens de navegador sem suporte |

Não há contrato comercial, SLA ou suporte oficial dos provedores neste projeto. A dependência é
assumida e documentada como risco (ver [`riscos-eticos.md`](riscos-eticos.md), R10).

---

## 10. Estrutura de custos

| Custo | Natureza | No MVP |
|---|---|---|
| **Visão (Gemini)** | Por imagem enviada | Free tier / limite da chave do usuário |
| **Texto (Groq)** | Tokens de entrada e saída | Free tier / limite da chave do usuário |
| **Áudio (Groq)** | Segundos/minutos de áudio transcritos | Free tier / limite da chave do usuário |
| **Hospedagem** | GitHub Pages | Gratuita para repositório público |
| **Infraestrutura própria** | Servidor, banco, domínio | Zero — não existe backend |
| **Desenvolvimento** | Tempo do autor | Custo acadêmico |

**Controles de custo no produto:** limites de 10 MB/1600 px para imagem, 2 min/25 MB para áudio,
30 mil caracteres de e-mail; uma requisição por vez por serviço; nenhum processamento em lote;
sem cache pago. O usuário pode revogar a chave a qualquer momento.

**Custo escondido a declarar:** sem backend, não há como impor cota por usuário. O limite é o da
chave dele. Isso é explicado no modal de configuração.

---

## 11. Entradas e saídas por serviço

| # | Tipo | Entrada | Serviço / modelo | Saída para o usuário | Limites |
|---|---|---|---|---|---|
| S1 | Visão | Print/foto JPG/PNG/WebP; redimensionada para 1600 px; JPEG 0,85; sem EXIF | Gemini `gemini-3.5-flash-lite` | Assunto, remetente, corpo, tópicos, qualidade, ilegíveis, avisos, flag de dados sensíveis | 10 MB; 60 s; `temperature` 0,1 |
| S2 | Texto | E-mail (editado) + tom escolhido | Groq `openai/gpt-oss-120b` | Resumo, intenção, tom do remetente, urgência, tópicos, ações, glossário, lacunas, riscos e rascunho | 30 mil caracteres; 45 s; `temperature` 0,2; `json_object` |
| S3 | Áudio | Gravação de até 2 min ou arquivo | Groq `whisper-large-v3-turbo` | Transcrição em PT-BR editável, idioma, duração, avisos | 2 min; 25 MB; 60 s; `language=pt` |
| S2' | Texto (instrução) | Instrução transcrita + e-mail + triagem + tom | Groq `openai/gpt-oss-120b` | Rascunho ajustado, citação, grounded, lacunas e avisos | Resposta curta; sem inventar dado |

### 11.1 Schemas esperados

**Visão**

```json
{
  "assunto": "string",
  "remetente": "string",
  "texto_extraido": "string",
  "topicos": ["string"],
  "qualidade": "alta|media|baixa",
  "ilegivel": ["string"],
  "dados_sensiveis_detectados": true,
  "avisos": ["string"],
  "erro_escopo": null
}
```

**Triagem**

```json
{
  "summary": "string",
  "intent": "pedido|cobranca|reclamacao|informacao|outro",
  "intentEvidence": "trecho literal",
  "senderTone": "neutro|cordial|impaciente|agressivo|urgente",
  "toneEvidence": "trecho literal",
  "urgency": "baixa|media|alta",
  "urgencyReason": "string",
  "topics": [{ "title": "string", "explanation": "string", "source": "trecho literal" }],
  "flashcards": [{ "question": "ação", "answer": "detalhe", "source": "trecho literal" }],
  "glossary": [{ "term": "dado extraído", "definition": "valor/observação" }],
  "gaps": ["string"],
  "risks": [{ "type": "phishing|dados_sensiveis|juridico|outro", "description": "string", "evidence": "trecho", "severity": "baixa|media|alta" }],
  "draftReply": "string com [completar]",
  "warnings": ["string"]
}
```

**Instrução**

```json
{
  "draftReply": "rascunho completo já ajustado, com [completar] onde faltar dado",
  "citation": "trecho literal do e-mail que sustenta o rascunho",
  "grounded": true,
  "gaps": ["dado ausente que virou [completar]"],
  "warnings": ["string"]
}
```

Entrada do ajuste: instrução (digitada ou transcrita) + e-mail + rascunho atual + tom. O rascunho
ajustado substitui o atual na aba “Resposta”, o “Revisei” é desmarcado e a cópia/exportação ficam
bloqueadas até nova revisão humana. Se não houver triagem/rascunho, o app pede para gerar a triagem
antes e não chama a IA. O serviço também aceita os nomes em português (`citacoes`, `lacunas`,
`avisos`) como alternativa, mas o contrato é o acima.

A UI valida o JSON antes de renderizar. Se a validação falhar, mostra o texto bruto em um bloco
seguro e um aviso — nunca quebra a tela nem inventa campos. Campos desconhecidos (como o antigo
`quiz`) são ignorados.

---

## 12. Arquitetura

```mermaid
flowchart LR
  U["Usuário"] -->|"texto, print, voz"| UI["UI estática<br/>HTML + CSS + JS"]
  UI --> E["Camada ética local<br/>scanner · redação · escopo · consentimento"]
  E -->|"conteúdo aprovado"| O["Orquestrador<br/>js/app.js"]
  O --> V["services/vision.js"]
  O --> T["services/text.js"]
  O --> A["services/audio.js"]
  V -->|"print redimensionado"| G["Google Gemini<br/>gemini-3.5-flash-lite"]
  T -->|"e-mail + tom + instrução"| Q["Groq<br/>openai/gpt-oss-120b"]
  A -->|"áudio"| W["Groq Whisper<br/>whisper-large-v3-turbo"]
  O --> S[("sessionStorage<br/>chaves")]
  O --> H[("localStorage<br/>histórico + auditoria")]
```

```text
Navegador (GitHub Pages — HTML/CSS/JS, sem backend)
│
├─ Camada ética local (nenhuma chamada de rede)
│  ├─ scanner de dados sensíveis + redação
│  ├─ classificador de escopo + mensagens de recusa
│  ├─ consentimento e checklist pré-envio
│  └─ log de transparência (o que foi enviado, para quem, quando)
│
├─ Orquestrador (js/app.js)
│  ├─ S1 Visão  ──► Google Gemini  (print → texto estruturado)
│  ├─ S2 Texto  ──► Groq LLM       (e-mail → triagem + rascunho; instrução → ajuste)
│  └─ S3 Áudio  ──► Groq Whisper   (instrução falada → transcrição)
│
├─ Adaptadores de serviço (interface comum, troca de provedor fácil)
├─ Store: sessionStorage (chaves) + localStorage (histórico/auditoria)
└─ UI: estados, erros por serviço, revisão, cópia e exportação
```

### 12.1 Por que três serviços de tipos diferentes

| Serviço | Modalidade | Transformação | Por que não dá para substituir por outro |
|---|---|---|---|
| S1 | Visão | imagem → texto estruturado | Um LLM de texto não lê o print; é a porta de entrada para quem recebe o e-mail no celular |
| S2 | Texto | texto → triagem estruturada + rascunho | É o raciocínio sobre o conteúdo; não transcreve áudio nem lê imagem |
| S3 | Áudio | fala → texto | Um LLM de texto não recebe áudio bruto; STT permite instruir a resposta falando |

Usar o mesmo LLM para a triagem **e** para aplicar a instrução não conta como dois serviços: é o
mesmo tipo, chamado duas vezes. O valor está na combinação de modalidades.

### 12.2 Fronteiras de confiança

| Fronteira | O que atravessa | Controle |
|---|---|---|
| Navegador → Gemini | Print redimensionado, sem EXIF | Consentimento, aviso, redimensionamento, nenhuma retenção local da imagem |
| Navegador → Groq | Texto do e-mail (idealmente redigido), tom e instrução | Scanner/redação no texto; aviso de que o áudio vai antes de qualquer máscara |
| Provedor → navegador | JSON gerado | Validação de schema, renderização com `textContent`, revisão humana |
| Navegador → armazenamento | Histórico/auditoria | Sem mídia, prévia curta já mascarada, limite de 30 itens, botão limpar |
| Navegador → chave | Chave em memória de sessão | `sessionStorage`, campo mascarado, sem log, aviso para chave de teste |
| E-mail recebido → modelo | Texto potencialmente malicioso | Tratado como dado; detector de injection; system prompt; aviso na UI |

---

## 13. Métricas de sucesso do MVP

| Métrica | Meta | Como verificar | Situação |
|---|---|---|---|
| Tempo até a primeira triagem (e-mail de 1 página) | < 60 s | Cronômetro na demo e no teste T4 | A medir |
| Triagem com evidência | 100% de intenção, tom e urgência com trecho | Inspeção visual + teste T3 | A validar |
| Lacunas em vez de invenção | 100% dos dados ausentes como `[completar]` ou `gaps` | Teste com e-mail sem prazo/valor | A validar |
| Riscos sinalizados | 100% dos cards de risco com tipo, evidência e severidade | Teste com print de phishing fictício | A validar |
| Erros com mensagem e ação específicas | 100% dos códigos previstos | Testes T1, T2, T11, T13 | A validar |
| Chaves no repositório | 0 | `grep` da seção 11.4 do README | A rodar |
| Fluxo completo em 375 px | Sem overflow horizontal; alvos ≥ 44 px | Teste T18 | A validar |
| Acessibilidade por teclado | Todo o fluxo operável sem mouse | Teste T18 | A validar |
| Recusas de escopo | 7 categorias testadas | Testes T8, T9 e casos adicionais | A validar |
| Histórico após recarregar | 100% dos itens (até 30) | Teste T14 | A validar |
| Envio automático | 0 ocorrências por desenho | Inspeção do código e da UI | A validar |

> As colunas “Situação” começam como “A medir/A validar” de propósito: este documento descreve o
> alvo, não um resultado. Substitua por “OK + link do print” somente depois de executar o teste.

### 13.1 Métricas que o MVP **não** mede

- Precisão real da triagem contra um conjunto rotulado por humanos.
- Taxa de phishing detectado (exigiria base de e-mails e análise de cabeçalhos).
- Qualidade percebida do rascunho (exigiria avaliação com usuários).
- Retenção, conversão ou receita (não há telemetria nem login).

---

## 14. Riscos em uma página

| Risco | Controle principal | Residual |
|---|---|---|
| Dados pessoais no e-mail/print | Consentimento, scanner, redação, histórico sem mídia | O provedor recebe o print antes de qualquer máscara |
| Senhas, tokens e dados bancários | Detecção específica + bloqueio até decisão | Regex não cobre todo formato |
| Phishing no e-mail recebido | Sinalização com evidência + aviso para não clicar | O app não valida cabeçalhos nem links |
| Impersonação/spam pelo usuário | Recusas locais antes da API | Heurística pode ser contornada |
| Envio automático | O app não envia; cópia/exportação após revisão | Usuário pode copiar sem revisar |
| Alucinação de prazo/valor | `[completar]`, citação, lacunas, revisão | O modelo pode errar a interpretação |
| Prompt injection no corpo | E-mail como dado + detector + system prompt | Detecção lexical, não semântica |
| XSS na saída | `textContent`, sanitização, CSP | Depende de disciplina no código |
| Dependência de terceiros | Retry, erros claros, config centralizada | Sem backend, não há cache/proxy |

O mapa completo está em [`riscos-eticos.md`](riscos-eticos.md).

---

## 15. Premissas e questões em aberto

| # | Premissa | Impacto se estiver errada |
|---|---|---|
| P1 | O free tier dos provedores é suficiente para a demo | Pode ser necessário limitar o tamanho do e-mail ou usar outra chave |
| P2 | O navegador da banca suporta ES Modules e `fetch` | O app não roda em navegadores muito antigos; testar antes |
| P3 | O microfone pode estar bloqueado na sala | Há upload de áudio e áudio de exemplo como fallback |
| P4 | Os modelos configurados continuam disponíveis na data da demo | Trocar o ID em `config.js` e revalidar com o smoke test |
| P5 | O autor consegue explicar o código gerado com apoio de IA | Ler `docs/uso-de-ia.md` e ensaiar as respostas do roteiro |
| P6 | O print de exemplo não contém dados reais | Substituir por material fictício antes de publicar |

**Questões em aberto para os integrantes:**

- [ ] Os nomes em `{{NOME_1}}` e `{{NOME_2}}` estão corretos no README e nos slides?
- [ ] A URL publicada e a do repositório já foram testadas em janela anônima?
- [ ] Quais evidências (prints/vídeo) já existem em `docs/evidencias/`?
- [ ] Algum modelo precisou ser trocado em relação ao planejado?
- [ ] O print de exemplo e o áudio de exemplo são próprios e estão creditados?

---

## 16. Referências internas

- [`README.md`](../README.md) — visão geral, execução, chaves, deploy e uso de IA.
- [`riscos-eticos.md`](riscos-eticos.md) — mapa de riscos, controles C1–C12 e recusas.
- [`decisoes.md`](decisoes.md) — decisões de arquitetura e alternativas descartadas.
- [`como-testar.md`](como-testar.md) — passo a passo de teste para professor/aluno.
- [`roteiro-apresentacao.md`](roteiro-apresentacao.md) — roteiro de 5 minutos e Q&A.
- [`uso-de-ia.md`](uso-de-ia.md) — declaração de uso de IA no desenvolvimento.
- [`sprint3-spec.md`](sprint3-spec.md) — especificação de adaptação do produto.

---

*Documento de projeto acadêmico. Não é peça de marketing nem parecer jurídico. Números de
desempenho só devem ser adicionados após medição real.*
