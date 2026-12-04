// Respostas simuladas para testes de interface (Playwright).
// NÃO são resultados reais de IA e não devem ser apresentados como tal.
export const visionFixture = {
  texto_extraido:
    'Fotossíntese. A planta absorve dióxido de carbono e água; com energia da luz solar, produz glicose e libera oxigênio. O processo ocorre nos cloroplastos. Fase clara: ATP e NADPH. Fase escura: Ciclo de Calvin.',
  topicos: ['Fotossíntese', 'Entradas e saídas', 'Cloroplastos', 'Fases do processo'],
  qualidade: 'alta',
  ilegivel: [],
  dados_sensiveis_detectados: false,
  avisos: [],
  erro_escopo: null,
};

export const studyFixture = {
  summary:
    'A fotossíntese converte dióxido de carbono e água em glicose, usando energia da luz solar e liberando oxigênio. Ocorre nos cloroplastos, em duas fases: clara (ATP e NADPH) e escura (Ciclo de Calvin).',
  topics: [
    {
      title: 'Equação geral',
      explanation: 'Dióxido de carbono + água + luz produzem glicose e oxigênio.',
      source: 'A planta absorve dióxido de carbono e água; com energia da luz solar, produz glicose e libera oxigênio.',
    },
    {
      title: 'Local',
      explanation: 'O processo acontece nos cloroplastos.',
      source: 'O processo ocorre nos cloroplastos.',
    },
    {
      title: 'Fases',
      explanation: 'A fase clara gera ATP e NADPH; a fase escura corresponde ao Ciclo de Calvin.',
      source: 'Fase clara: ATP e NADPH. Fase escura: Ciclo de Calvin.',
    },
  ],
  flashcards: [
    { question: 'Quais são as entradas da fotossíntese?', answer: 'Dióxido de carbono, água e luz solar.', source: 'A planta absorve dióxido de carbono e água; com energia da luz solar' },
    { question: 'O que a fotossíntese produz?', answer: 'Glicose e oxigênio.', source: 'produz glicose e libera oxigênio' },
    { question: 'Onde ocorre a fotossíntese?', answer: 'Nos cloroplastos.', source: 'O processo ocorre nos cloroplastos.' },
    { question: 'O que a fase clara produz?', answer: 'ATP e NADPH.', source: 'Fase clara: ATP e NADPH.' },
    { question: 'Qual é o nome da fase escura?', answer: 'Ciclo de Calvin.', source: 'Fase escura: Ciclo de Calvin.' },
  ],
  quiz: [
    {
      question: 'Qual gás é liberado na fotossíntese?',
      options: ['Oxigênio', 'Nitrogênio', 'Metano', 'Hidrogênio'],
      correct: 0,
      explanation: 'O texto afirma que a planta libera oxigênio.',
      source: 'produz glicose e libera oxigênio',
    },
    {
      question: 'Onde ocorre o processo?',
      options: ['Mitocôndria', 'Cloroplasto', 'Núcleo', 'Ribossomo'],
      correct: 1,
      explanation: 'O texto cita os cloroplastos.',
      source: 'O processo ocorre nos cloroplastos.',
    },
    {
      question: 'Qual fase produz ATP e NADPH?',
      options: ['Fase escura', 'Ciclo de Calvin', 'Fase clara', 'Respiração'],
      correct: 2,
      explanation: 'A fase clara é associada a ATP e NADPH.',
      source: 'Fase clara: ATP e NADPH.',
    },
  ],
  glossary: [
    { term: 'Cloroplasto', definition: 'Estrutura da célula vegetal onde ocorre a fotossíntese.' },
    { term: 'ATP', definition: 'Molécula que armazena e transfere energia na célula.' },
    { term: 'Ciclo de Calvin', definition: 'Conjunto de reações da fase escura da fotossíntese.' },
  ],
  gaps: ['Respiração celular não consta no material.'],
  warnings: [],
};

export const answerFixture = {
  answer:
    'Segundo o material, a fotossíntese ocorre nos cloroplastos, usa dióxido de carbono, água e luz solar e produz glicose e oxigênio. A fase clara gera ATP e NADPH; a escura é o Ciclo de Calvin.',
  citation: 'Fase clara: ATP e NADPH. Fase escura: Ciclo de Calvin.',
  grounded: true,
  warnings: [],
};

export const transcriptFixture = {
  text: 'Explique o processo de fotossíntese mostrado na imagem, citando as entradas e as saídas.',
  language: 'pt',
  durationSec: 7,
  warnings: [],
};
