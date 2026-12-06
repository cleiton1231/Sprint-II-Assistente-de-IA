// Respostas simuladas do EcoMail Triagem para testes de interface (Playwright).
// NÃO são resultados reais de IA e não devem ser apresentados como tal.
export const visionFixture = {
  texto_extraido:
    'De: Mariana Lopes\nPara: Equipe EcoMail\nAssunto: Cobrança duplicada — pedido #4821\n\nOlá, tudo bem?\n\nFui cobrada duas vezes no cartão pelo pedido #4821. O protocolo do primeiro atendimento é 99812.\nPreciso do reembolso e gostaria de confirmar o prazo. Podem me ajudar?\n\nObrigada,\nMariana Lopes',
  topicos: ['Cobrança duplicada', 'Pedido #4821', 'Protocolo 99812', 'Pedido de reembolso'],
  qualidade: 'alta',
  ilegivel: [],
  dados_sensiveis_detectados: false,
  avisos: [],
  erro_escopo: null,
};

export const studyFixture = {
  summary:
    'A cliente relata cobrança duplicada no pedido #4821 e pede reembolso, citando o protocolo 99812. O prazo não foi informado no e-mail.',
  intent: 'reclamacao',
  intentEvidence: 'Fui cobrada duas vezes no cartão pelo pedido #4821.',
  senderTone: 'cordial',
  toneEvidence: 'Olá, tudo bem? ... Podem me ajudar?',
  urgency: 'media',
  urgencyReason: 'Há cobrança duplicada e pedido de reembolso, mas não há prazo crítico explícito.',
  topics: [
    {
      title: 'Cobrança duplicada',
      explanation: 'A cliente afirma ter sido cobrada duas vezes pelo mesmo pedido.',
      source: 'Fui cobrada duas vezes no cartão pelo pedido #4821.',
    },
    {
      title: 'Protocolo anterior',
      explanation: 'O primeiro atendimento gerou o protocolo 99812.',
      source: 'O protocolo do primeiro atendimento é 99812.',
    },
    {
      title: 'Pedido de reembolso',
      explanation: 'A cliente quer o reembolso e a confirmação do prazo.',
      source: 'Preciso do reembolso e gostaria de confirmar o prazo.',
    },
  ],
  flashcards: [
    { question: 'Confirmar a duplicidade da cobrança', answer: 'Validar o pedido #4821 e o protocolo 99812 no sistema.', source: 'pedido #4821 ... protocolo ... 99812' },
    { question: 'Informar o prazo do reembolso', answer: 'O prazo não consta no e-mail; usar [completar] até validar a política.', source: 'gostaria de confirmar o prazo' },
    { question: 'Registrar a resposta no protocolo', answer: 'Manter o protocolo 99812 como referência do atendimento.', source: 'O protocolo do primeiro atendimento é 99812.' },
  ],
  glossary: [
    { term: 'Pedido', definition: '#4821' },
    { term: 'Protocolo', definition: '99812' },
    { term: 'Canal', definition: 'Cartão' },
  ],
  gaps: ['Prazo do reembolso não consta no e-mail.', 'Valor da cobrança duplicada não consta no e-mail.'],
  risks: [
    {
      type: 'dados_sensiveis',
      description: 'O e-mail menciona cartão e pedido; não inclui número completo do cartão, mas exige cuidado.',
      evidence: 'Fui cobrada duas vezes no cartão',
      severity: 'media',
    },
  ],
  draftReply:
    'Olá, Mariana.\n\nObrigado pelo contato. Registramos o pedido #4821 e o protocolo 99812. Vamos verificar a cobrança duplicada e dar andamento ao reembolso. O prazo é [completar] e o valor é [completar].\n\nAssim que tivermos a confirmação, retornaremos por este canal.\n\nAtenciosamente,\nEquipe EcoMail',
  warnings: ['O prazo e o valor do reembolso não constam no e-mail; não invente esses dados.'],
};

// Ajuste do rascunho pela instrução de voz (schema ADJUST_SCHEMA em js/prompts.js).
export const answerFixture = {
  draftReply:
    'Olá, Mariana.\n\nO reembolso foi aprovado e o valor será devolvido em até cinco dias úteis. Registramos o pedido #4821 e o protocolo 99812. Qualquer dúvida, seguimos por este canal.\n\nAtenciosamente,\nEquipe EcoMail',
  citation: 'Preciso do reembolso e gostaria de confirmar o prazo.',
  grounded: true,
  gaps: ['O valor do reembolso não consta no e-mail.'],
  warnings: ['O prazo de cinco dias foi informado na instrução, não no e-mail original.'],
};

export const transcriptFixture = {
  text: 'Responda à Mariana confirmando que o reembolso foi aprovado e que o valor será devolvido em até cinco dias úteis. Use um tom empático.',
  language: 'pt',
  durationSec: 9,
  warnings: [],
};
