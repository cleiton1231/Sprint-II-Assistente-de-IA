# IS Canvas — EstudoAtivo

**Sprint 3 (TI2) · MVP de sistema inteligente com três serviços de IA**
**Integrantes:** {{NOME_1}} e {{NOME_2}}
**Última atualização:** 2026-12-04
**Documentos relacionados:** [`README.md`](../README.md) · [`riscos-eticos.md`](riscos-eticos.md) · [`decisoes.md`](decisoes.md)

> Este é um **IS Canvas novo e completo**. Não existe Atividade I neste diretório, então não há
> comparação "antes → depois" a inventar. A seção 8 explica como adaptar o canvas caso a
> disciplina exija a evolução de um trabalho anterior.

---

## 0. Resumo em uma página

| Bloco | Síntese |
|---|---|
| **Proposição de valor** | Transformar a foto de um material de estudo em um pacote de estudo ativo verificável (resumo, tópicos, flashcards, quiz, glossário e respostas por voz), com citação da fonte, lacunas explícitas, privacidade por padrão e recusas de escopo. |
| **Segmentos de clientes** | Estudantes do ensino médio e superior que já fotografam material; professores em uso pessoal para preparar revisão. |
| **Canais** | Aplicação web estática publicada no GitHub Pages, sem instalação e compartilhável por link. |
| **Relacionamento** | Autoatendimento com onboarding curto, transparência de custos/limites e nenhuma coleta de dados pelo projeto. |
| **Fontes de receita** | Projeto acadêmico gratuito; custo marginal pago pelo usuário via chave própria em free tier. |
| **Recursos principais** | Orquestração client-side, prompts com grounding, camada ética local, UI de revisão e histórico local. |
| **Atividades principais** | Ingestão multimodal, extração estruturada, geração fundamentada, transcrição de voz, revisão humana e tratamento de erros. |
| **Parcerias principais** | Groq (texto e áudio), Google Gemini (visão) e GitHub (hospedagem). |
| **Estrutura de custos** | Tokens de texto/áudio e chamadas de visão; sem infraestrutura própria; custo próximo de zero no free tier. |

**Aposta central:** o diferencial não é "gerar resumo com IA" — isso é commodity. É entregar um
estudo **rastreável, revisável e com limites claros**, sem pedir que o estudante confie
cegamente na máquina e sem coletar os dados dele.

---

## 1. Proposição de valor

### 1.1 Frase de valor

> **"Transforme uma foto do seu material em um plano de estudo verificável — resumo, flashcards,
> quiz e respostas por voz — com a fonte à vista e limites explícitos, sem terceirizar o seu
> raciocínio."**

### 1.2 Problema que resolve

| Dor observada | Consequência hoje | Como o EstudoAtivo responde |
|---|---|---|
| O material já está no celular, mas o estudo continua passivo (reler, grifar) | Baixa retenção e sensação de "estudei, mas não sei se aprendi" | Converte o texto extraído em perguntas, flashcards e quiz para recuperação ativa |
| Ferramentas de IA respondem sem mostrar a origem | O aluno estuda uma alucinação como se fosse o material | Cada tópico, flashcard e questão cita um trecho literal; o que não está no material vira lacuna |
| O aluno não sabe o que foi enviado nem para quem | Risco de vazar CPF, nome, endereço ou dados de saúde tirados da foto | Consentimento, scanner local, redação, log de transparência e histórico apagável |
| Ferramentas prontas fazem a tarefa no lugar do aluno | Dependência e violação acadêmica | Recusas de escopo (prova, autoria, risco) e foco em explicação/treino |
| Chaves de API são um obstáculo para um projeto estático | Sem backend, não há como esconder segredo no servidor | Chave fornecida pelo usuário, guardada só na sessão, com aviso para usar chave de teste |

### 1.3 Diferenciais defensáveis no MVP

1. **Rastreabilidade obrigatória:** o schema de saída exige `source` por tópico, flashcard e questão; o prompt proíbe afirmar sem base.
2. **Humano no loop:** tudo nasce como rascunho; exportar exige marcar "revisei"; o quiz só revela a resposta depois da tentativa.
3. **Privacidade por arquitetura:** não há backend, não há conta, não há analytics; chaves em `sessionStorage` e histórico sem mídia.
4. **Escopo explícito:** a recusa é uma funcionalidade, não uma falha — e fica registrada no histórico.
5. **Erros honestos:** status "falhou" com código e ação, em vez de resposta inventada ou tela quebrada.

### 1.4 O que a proposta **não** promete

- Não garante aprendizado nem substitui professor, monitoria ou avaliação formal.
- Não corrige provas, não dá nota e não escreve trabalho para entrega.
- Não é ferramenta médica, jurídica ou financeira.
- Não garante OCR perfeito nem transcrição perfeita.
- Não oferece colaboração, login, sincronização entre dispositivos ou armazenamento em nuvem.

---

## 2. Segmentos de clientes

| Segmento | Perfil | Trabalho a realizar | Por que adotaria | Risco/atrito |
|---|---|---|---|---|
| **Primário — estudante do ensino superior** | 18–30 anos, usa celular para fotografar slides e quadros, estuda para provas | Transformar material disperso em revisão ativa na véspera da prova | Rapidez, citação da fonte e quiz gerado do próprio material | Precisa criar chave gratuita; desconfiança de "mais um chatbot" |
| **Secundário — estudante do ensino médio** | 15–18 anos, apoio de professores e cursinho | Entender conteúdo e treinar com perguntas | Interface simples e resposta por voz | Letramento técnico menor; chaves exigem um adulto/professor |
| **Terciário — professor em uso pessoal** | Prepara listas e revisões | Gerar perguntas de treino a partir do próprio material | Controle do conteúdo e revisão antes de usar | Não é ferramenta de gestão de turma; não há compartilhamento |
| **Fora do alvo** | Instituições, pacientes, equipes jurídicas | Decisões de alto risco | — | O produto recusa esses usos por desenho |

**Persona de referência (ilustrativa, sem dados reais):** "Marina, 21 anos, cursa Administração,
fotografa o quadro no fim da aula e estuda pelo celular no ônibus. Quer saber se entendeu o
conteúdo, não só reler. Tem pouco tempo e não quer pagar assinatura."

---

## 3. Canais

| Canal | Como funciona | Papel no MVP |
|---|---|---|
| **Aplicação web estática (GitHub Pages)** | URL pública, sem instalação, funciona em desktop e mobile | Canal principal e único obrigatório |
| **Link direto / QR code na apresentação** | Compartilhamento da URL do projeto | Aquisição em contexto acadêmico |
| **Repositório público** | Código, README, documentação e evidências | Transparência e avaliação |
| **Demonstração ao vivo** | Roteiro de 5 minutos com os três serviços | Prova de valor para a banca |

**Fora do MVP:** lojas de aplicativos, extensão de navegador, integração com LMS, e-mail
marketing, redes sociais pagas.

---

## 4. Relacionamento com clientes

| Dimensão | Decisão | Evidência no produto |
|---|---|---|
| **Onboarding** | Modal de primeira visita explica o que o app faz, os três serviços, o uso das chaves e o aviso de IA | Flag em `sessionStorage`; botão "Entendi" |
| **Expectativa** | O app declara limites antes de o usuário enviar dados | Tela "Como funciona", aviso permanente, consentimento |
| **Suporte** | Autoatendimento: mensagens de erro específicas + ação de recuperação | Mapa `código → mensagem → ação` |
| **Controle** | O usuário pode esquecer chaves, limpar histórico e apagar a sessão | Botões "Esquecer chaves" e "Limpar histórico" com confirmação |
| **Transparência** | Painel mostra o que foi enviado, para qual serviço, quando e com qual status | `estudoAtivo.audit.v1` sem conteúdo |
| **Tom** | Educacional, direto, sem promessas de nota ou diagnóstico | Textos de recusa com alternativa de estudo |

Não há cadastro, e-mail, newsletter ou contato comercial: o relacionamento é inteiramente
autoatendido e mediado pela interface.

---

## 5. Fontes de receita

| Item | Situação |
|---|---|
| **Modelo** | Projeto acadêmico **gratuito**, sem cobrança |
| **Custo marginal** | Pago pelo próprio usuário por meio da chave de API dele, no free tier ou com limite de gasto |
| **Receita do projeto** | Nenhuma nesta sprint |
| **Sustentabilidade** | Free tier dos provedores + hospedagem estática gratuita |
| **Transparência de custo** | O README e a tela "Como funciona" explicam que o consumo é da chave do usuário |

**Hipóteses de monetização futura (não implementadas):** versão institucional com proxy de
chaves, plano com histórico sincronizado, licenciamento para escolas. Nada disso faz parte do
MVP e não deve ser apresentado como pronto.

---

## 6. Recursos principais

| Recurso | Descrição | Onde vive |
|---|---|---|
| **Orquestração client-side** | Máquina de estados que encadeia ética → visão → texto → áudio, com cancelamento e retry | `js/app.js` |
| **Prompts com grounding** | Instruções versionadas que exigem citação literal e "não consta no material" | `js/prompts.js` |
| **Camada ética local** | Scanner de dados sensíveis, redação, classificação de escopo e detector de injection | `js/ethics.js` |
| **Adaptadores de serviço** | Interface comum de I/O e erros normalizados; troca de provedor sem mexer na UI | `js/services/*.js` |
| **UI de revisão** | Texto extraído editável, transcrição editável, abas de estudo, checklist de revisão | `js/ui.js`, `index.html` |
| **Histórico e auditoria locais** | Persistência versionada, exportação e limpeza | `js/store.js` |
| **Exemplos prontos** | Imagem de material e áudio de pergunta para testar sem dados reais | `assets/exemplos/` |
| **Documentação e evidências** | Canvas, riscos, decisões, roteiro e prints | `docs/` |

**Recursos que o projeto deliberadamente não tem:** backend, banco de dados, CDN, framework,
sistema de login e telemetria.

---

## 7. Atividades principais

```text
[1] Ingestão            → upload/câmera/colar/arrastar ou exemplo
[2] Pré-processamento   → redimensionar, remover EXIF, validar tamanho
[3] Ética pré-envio     → consentimento, scanner, redação, classificação de escopo
[4] S1 Visão            → imagem → texto, tópicos, qualidade, ilegíveis, avisos
[5] Revisão da extração → aluno corrige o texto e confirma
[6] S2 Texto            → material → resumo, tópicos, flashcards, quiz, glossário, lacunas
[7] Revisão humana      → aluno edita, confere citações, marca "revisei"
[8] Exportação          → Markdown/JSON somente após revisão
[9] S3 Áudio            → gravar/enviar → transcrever → editar transcrição
[10] S2 Resposta        → pergunta + material → resposta curta com citação ou "não consta"
[11] Registro           → histórico com status e painel de transparência
```

### 7.1 Sequência crítica (caminho feliz)

```mermaid
sequenceDiagram
  autonumber
  actor A as Estudante
  participant UI as UI
  participant E as Camada ética
  participant V as Gemini visão
  participant T as Groq texto
  participant G as Groq Whisper
  A->>UI: envia foto + aceita consentimento
  UI->>E: escaneia e redige dados sensíveis
  E-->>UI: texto aprovado / alerta
  UI->>V: imagem redimensionada + prompt
  V-->>UI: JSON com texto, tópicos, qualidade
  A->>UI: revisa extração e pede estudo
  UI->>T: material + prompt de grounding
  T-->>UI: resumo, cards, quiz, lacunas
  A->>UI: revisa e exporta
  A->>UI: grava pergunta
  UI->>G: áudio
  G-->>UI: transcrição editável
  UI->>T: pergunta + material
  T-->>UI: resposta com citação
```

### 7.2 Tratamento de falhas como atividade de produto

- Erro em um serviço **não apaga** o que já foi gerado.
- 429/5xx/timeout têm até duas retentativas automáticas com 1 s e 3 s; depois, botão manual.
- Cada erro tem código, mensagem em português e ação (tentar de novo, abrir configurações,
  trocar arquivo).
- Recusa de escopo é registrada como `recusado`, não como falha.

---

## 8. Parcerias principais

| Parceiro | Papel | Dependência | Mitigação |
|---|---|---|---|
| **Groq** | LLM de texto (S2) e transcrição Whisper (S3) | Disponibilidade, limites de taxa, mudança de modelo | IDs em `config.js`; retry; mensagens específicas; adaptador permite trocar provedor |
| **Google Gemini** | Visão (S1) | Disponibilidade, limites, política de conteúdo | Timeout maior; downscale; fallback de erro claro; modelo centralizado |
| **GitHub** | Hospedagem estática (Pages) e repositório | Indisponibilidade do Pages | Rodar localmente com `python3 -m http.server`; prints/vídeo de contingência |
| **Navegador do usuário** | Execução de todo o app | Suporte a ES Modules, `MediaRecorder`, `fetch` | Fallback de upload de áudio; mensagens de navegador sem suporte |

Não há contrato comercial, SLA ou suporte oficial dos provedores neste projeto. A dependência é
assumida e documentada como risco (ver [`riscos-eticos.md`](riscos-eticos.md), risco R11).

---

## 9. Estrutura de custos

| Custo | Natureza | No MVP |
|---|---|---|
| **Visão (Gemini)** | Por imagem enviada | Free tier / limite da chave do usuário |
| **Texto (Groq)** | Tokens de entrada e saída | Free tier / limite da chave do usuário |
| **Áudio (Groq)** | Segundos/minutos de áudio transcritos | Free tier / limite da chave do usuário |
| **Hospedagem** | GitHub Pages | Gratuita para repositório público |
| **Infraestrutura própria** | Servidor, banco, domínio | Zero — não existe backend |
| **Desenvolvimento** | Tempo da dupla | Custo acadêmico |

**Controles de custo no produto:** limites de 10 MB/1600 px para imagem, 2 min/25 MB para áudio,
30 mil caracteres de material; uma requisição por vez por serviço; nenhum processamento em
lote; sem cache pago. O usuário pode revogar a chave a qualquer momento.

**Custo escondido a declarar:** sem backend, não há como impor cota por usuário. O limite é o da
chave dele. Isso é explicado no modal de configuração.

---

## 10. Entradas e saídas por serviço

| # | Tipo | Entrada | Serviço / modelo | Saída para o usuário | Limites |
|---|---|---|---|---|---|
| S1 | Visão | Imagem JPG/PNG/WebP; redimensionada para 1600 px; JPEG 0,85; sem EXIF | Gemini `gemini-2.5-flash` | Texto extraído editável, tópicos, qualidade (alta/média/baixa), trechos ilegíveis, avisos, flag de dados sensíveis, `erro_escopo` | 10 MB; 60 s; `temperature` 0,1 |
| S2 | Texto | Material extraído (editado) + pedido do usuário | Groq `llama-3.3-70b-versatile` | Resumo, tópicos explicados, 5 flashcards, quiz de 3 questões, glossário, citações, lacunas, avisos | 30 mil caracteres; 45 s; `temperature` 0,2; `json_object` |
| S3 | Áudio | Gravação de até 2 min ou arquivo de áudio | Groq `whisper-large-v3-turbo` | Transcrição em PT-BR editável, idioma, duração, avisos | 2 min; 25 MB; 60 s; `language=pt` |
| S2' | Texto (resposta) | Pergunta transcrita (editada) + material | Groq `llama-3.3-70b-versatile` | Resposta curta com citação literal; `grounded=false` e "não consta no material" quando não houver base | Resposta de até 6 frases |

### 10.1 Schemas esperados

**Visão**

```json
{
  "texto_extraido": "string",
  "topicos": ["string"],
  "qualidade": "alta|media|baixa",
  "ilegivel": ["string"],
  "dados_sensiveis_detectados": true,
  "avisos": ["string"],
  "erro_escopo": null
}
```

**Estudo**

```json
{
  "resumo": "string",
  "topicos": [{ "titulo": "string", "explicacao": "string", "fonte": "trecho literal" }],
  "flashcards": [{ "pergunta": "string", "resposta": "string", "fonte": "trecho literal" }],
  "quiz": [{ "pergunta": "string", "alternativas": ["..."], "correta": 0, "justificativa": "string", "fonte": "trecho literal" }],
  "glossario": [{ "termo": "string", "definicao": "string" }],
  "lacunas": ["string"],
  "avisos": ["string"]
}
```

**Resposta por voz**

```json
{ "resposta": "string", "citacao": "trecho literal", "fundamentada": true, "avisos": ["string"] }
```

A UI valida o JSON antes de renderizar. Se a validação falhar, mostra o texto bruto em um bloco
seguro e um aviso — nunca quebra a tela nem inventa campos.

---

## 11. Arquitetura

```mermaid
flowchart LR
  U["Estudante"] -->|"foto, voz, texto"| UI["UI estática<br/>HTML + CSS + JS"]
  UI --> E["Camada ética local<br/>scanner · redação · escopo · consentimento"]
  E -->|"conteúdo aprovado"| O["Orquestrador<br/>js/app.js"]
  O --> V["services/vision.js"]
  O --> T["services/text.js"]
  O --> A["services/audio.js"]
  V -->|"imagem redimensionada"| G["Google Gemini<br/>gemini-2.5-flash"]
  T -->|"material + pergunta"| Q["Groq<br/>llama-3.3-70b-versatile"]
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
│  ├─ S1 Visão  ──► Google Gemini  (imagem → JSON estruturado)
│  ├─ S2 Texto  ──► Groq LLM       (material → estudo; pergunta → resposta)
│  └─ S3 Áudio  ──► Groq Whisper   (voz → texto)
│
├─ Adaptadores de serviço (interface comum, troca de provedor fácil)
├─ Store: sessionStorage (chaves) + localStorage (histórico/auditoria)
└─ UI: estados, erros por serviço, revisão, exportação
```

### 11.1 Por que três serviços de tipos diferentes

| Serviço | Modalidade | Transformação | Por que não dá para substituir por outro |
|---|---|---|---|
| S1 | Visão | imagem → texto estruturado | Um LLM de texto não lê a foto; é a porta de entrada do material |
| S2 | Texto | texto → texto estruturado | É o raciocínio sobre o conteúdo; não transcreve áudio nem lê imagem |
| S3 | Áudio | fala → texto | Um LLM de texto não recebe áudio bruto; STT resolve a acessibilidade e a velocidade |

Usar o mesmo LLM para resumir **e** responder não conta como dois serviços: é o mesmo tipo,
chamado duas vezes. O valor está na combinação de modalidades, não no número de chamadas.

### 11.2 Fronteiras de confiança

| Fronteira | O que atravessa | Controle |
|---|---|---|
| Navegador → Gemini | Imagem redimensionada, sem EXIF | Consentimento, aviso, redimensionamento, nenhuma retenção local da imagem |
| Navegador → Groq | Texto (idealmente redigido) e áudio | Scanner/redação no texto; aviso explícito de que o áudio vai antes de qualquer máscara |
| Provedor → navegador | JSON gerado | Validação de schema, renderização com `textContent`, revisão humana |
| Navegador → armazenamento | Histórico/aula | Sem mídia, prévia de 200 caracteres já mascarada, limite de 30 itens, botão limpar |
| Navegador → chave | Chave em memória de sessão | `sessionStorage`, campo mascarado, sem log, aviso para chave de teste |

---

## 12. Métricas de sucesso do MVP

| Métrica | Meta | Como verificar | Situação |
|---|---|---|---|
| Tempo até o primeiro resumo (material de 1 página) | < 60 s | Cronômetro na demo e no teste T4 | A medir |
| Saídas com rótulo de IA | 100% | Inspeção visual de cada card + teste T3 | A validar |
| Itens de estudo com citação ou "não consta" | 100% dos tópicos, flashcards e questões | Teste com material pobre e pergunta fora do material | A validar |
| Erros com mensagem e ação específicas | 100% dos códigos previstos | Testes T1, T2, T11, T13 | A validar |
| Chaves no repositório | 0 | `grep` da seção 10.4 do README | A rodar |
| Fluxo completo em 375 px | Sem overflow horizontal; alvos ≥ 44 px | Teste T18 | A validar |
| Acessibilidade por teclado | Todo o fluxo operável sem mouse | Teste T18 | A validar |
| Recusas de escopo | 6 categorias testadas | Testes T5, T8, T9, T10 | A validar |
| Histórico após recarregar | 100% dos itens (até 30) | Teste T14 | A validar |

> As colunas "Situação" começam como "A medir/A validar" de propósito: este documento descreve o
> alvo, não um resultado. Substitua por "OK + link do print" somente depois de executar o teste.

### 12.1 Métricas que o MVP **não** mede

- Qualidade pedagógica do estudo (exigiria avaliação com estudantes e grupo de controle).
- Groundedness automática (exigiria um avaliador independente).
- Retenção de usuários, conversão ou receita (não há telemetria nem login).
- Satisfação subjetiva (apenas feedback informal na apresentação).

---

## 13. Evolução em relação à Atividade I

**Não há Atividade I neste diretório.** Portanto:

- Este canvas é **novo e completo**, não uma evolução.
- Não inventamos uma tabela "antes → depois", porque não existe baseline documentado.
- O slide 3 da apresentação deve dizer **"IS Canvas novo e completo"**, não "evolução".

### 13.1 Se a disciplina exigir uma Atividade I

Se a dupla tiver um canvas anterior em outra entrega, adapte **antes** da apresentação:

| Dimensão | O que registrar |
|---|---|
| Proposição de valor | Frase anterior → frase atual e o que mudou |
| Entradas | Quais dados entravam antes → hoje (imagem, texto, áudio) |
| Saídas | O que era entregue → hoje (estudo verificável com citações) |
| Serviços de IA | Quantos e de quais tipos → hoje 3 modalidades |
| Riscos | Riscos identificados antes → riscos e controles atuais |
| Escopo | O que foi cortado e por quê |

Sem essa base, mantenha a declaração de canvas novo. Uma evolução falsa é pior do que a ausência
de evolução.

---

## 14. Premissas e questões em aberto

| # | Premissa | Impacto se estiver errada |
|---|---|---|
| P1 | O tema é EstudoAtivo (não havia Atividade I) | Todo o canvas e os prompts precisam ser reescritos para o tema real |
| P2 | O free tier dos provedores é suficiente para a demo | Pode ser necessário limitar o tamanho do material ou usar outra chave |
| P3 | O navegador da banca suporta ES Modules e `fetch` | O app não roda em navegadores muito antigos; testar antes |
| P4 | O microfone pode estar bloqueado na sala | Há upload de áudio e áudio de exemplo como fallback |
| P5 | Os modelos configurados continuam disponíveis na data da demo | Trocar o ID em `config.js` e revalidar com o smoke test |
| P6 | A dupla consegue explicar o código gerado com apoio de IA | Ler `docs/uso-de-ia.md` e ensaiar as respostas da seção 13 do roteiro |

**Questões em aberto para os integrantes:**

- [ ] Os nomes em `{{NOME_1}}` e `{{NOME_2}}` estão corretos no README e nos slides?
- [ ] A URL publicada e a do repositório já foram testadas em janela anônima?
- [ ] O tema é mesmo EstudoAtivo ou veio de uma Atividade I?
- [ ] Quais evidências (prints/vídeo) já existem em `docs/evidencias/`?
- [ ] Algum modelo precisou ser trocado em relação ao planejado?

---

## 15. Referências internas

- [`README.md`](../README.md) — visão geral, execução, chaves, deploy e uso de IA.
- [`riscos-eticos.md`](riscos-eticos.md) — mapa de riscos, controles C1–C12 e recusas.
- [`decisoes.md`](decisoes.md) — decisões de arquitetura e alternativas descartadas.
- [`como-testar.md`](como-testar.md) — passo a passo de teste para professor/aluno.
- [`roteiro-apresentacao.md`](roteiro-apresentacao.md) — roteiro de 5 minutos e Q&A.
- [`uso-de-ia.md`](uso-de-ia.md) — declaração de uso de IA no desenvolvimento.

---

*Documento de projeto acadêmico. Não é peça de marketing nem parecer jurídico. Números de
desempenho só devem ser adicionados após medição real.*
