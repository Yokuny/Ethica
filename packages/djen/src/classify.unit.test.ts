import { describe, expect, it } from 'vitest';
import { classify, expertNames, isRelevant, lawyerSides, oabKey, type Specialty } from './classify.js';
import type { DjenItem } from './client.js';

// Every text here is synthetic: invented names, numbers and processes.

describe('classify — stages', () => {
  it('reconhece a nomeação nas formas escritas pelos juízes', () => {
    for (const text of [
      'Nomeio como perito o Sr. Carlos Mendes Prado.',
      'NOMEIO O PERITO Carlos Mendes Prado.',
      'Nomeio a perita Ana Paula Ribeiro.',
      'Nomeio perito Carlos Mendes Prado.',
      'Intime-se o perito nomeado para estimar os honorários.',
      'Nomeação de perito: Carlos Mendes Prado.',
      'Designo como perita do juízo Ana Paula Ribeiro.',
    ])
      expect(classify(text).stages, text).toContain('nomination');
  });

  it('reconhece a lista de reserva', () => {
    expect(classify('Em caso de recusa, nomeio sucessivamente Bruno Teles Moura.').stages).toContain('reserve_list');
    expect(classify('Na hipótese de recusa do perito, intime-se o seguinte.').stages).toContain('reserve_list');
  });

  it('reconhece a perícia determinada', () => {
    for (const text of [
      'Determino a realização de perícia no local.',
      'Determino a realização de prova pericial.',
      'Defiro a produção de prova pericial requerida pela autora.',
      'Defiro a prova pericial.',
      'Designo perícia para apurar os fatos.',
    ])
      expect(classify(text).stages, text).toEqual(['examination_ordered']);
  });

  it('reconhece a perícia marcada e devolve a data', () => {
    const scheduled = classify('A perícia será realizada no dia 15/01/2027, às 9h, na sede da empresa.');
    expect(scheduled.stages).toEqual(['examination_scheduled']);
    expect(scheduled.examinationDate).toBe('2027-01-15');
    expect(classify('Perícia designada para o dia 03/02/2027.').examinationDate).toBe('2027-02-03');
    expect(classify('Perícia agendada para 28/12/2026 às 14h.').examinationDate).toBe('2026-12-28');
  });

  it('perícia marcada sem data escrita não vira etapa', () => {
    expect(classify('A perícia será realizada no dia a ser informado.').stages).toEqual([]);
  });

  it('reconhece o laudo entregue e o prazo escrito', () => {
    const filed = classify('Laudo pericial juntado. Manifestem-se as partes no prazo de 10 (dez) dias.');
    expect(filed.stages).toEqual(['report_filed']);
    expect(filed.deadlineDays).toBe(10);
    expect(classify('Laudo apresentado no ID 123.').stages).toEqual(['report_filed']);
    expect(classify('Manifestar-se sobre o laudo.').deadlineDays).toBeUndefined();
  });

  it('não lê prazo fora do laudo', () => {
    expect(classify('Defiro a prova pericial. Quesitos no prazo de 15 dias.').deadlineDays).toBeUndefined();
  });

  it('reconhece a substituição ou escusa do perito', () => {
    for (const text of [
      'Destituo o perito anteriormente designado.',
      'Nomeio, em substituição, a perita Ana Paula Ribeiro.',
      'Acolho a escusa apresentada.',
      'Defiro a substituição do perito.',
    ])
      expect(classify(text).stages, text).toContain('expert_replaced');
  });

  it('uma publicação pode ter mais de uma etapa', () => {
    expect(
      classify(
        'Determino a realização de perícia. Nomeio como perito Carlos Mendes Prado. Em caso de recusa, Bruno Teles Moura.',
      ).stages,
    ).toEqual(['nomination', 'reserve_list', 'examination_ordered']);
  });

  it('sem etapa a publicação não é relevante', () => {
    const result = classify('Intimem-se as partes da sentença.');
    expect(result.stages).toEqual([]);
    expect(isRelevant(result)).toBe(false);
    expect(isRelevant(classify('Nomeio o perito Carlos Mendes Prado.'))).toBe(true);
  });
});

describe('classify — specialties', () => {
  const cases: [string, Specialty[]][] = [
    ['Nomeio como perito o engenheiro de segurança do trabalho Carlos Mendes Prado.', ['occupational_safety']],
    ['Perito nomeado: Dr. Carlos Mendes Prado, médico ortopedista, CRM 11111.', ['medical']],
    ['Nomeio a perita contadora Ana Paula Ribeiro, CRC 22222.', ['accounting']],
    [
      'Nomeio o perito Carlos Mendes Prado, engenheiro civil, para avaliar os vícios construtivos.',
      ['civil_construction'],
    ],
    ['Nomeio o perito avaliador Carlos Mendes Prado, CRECI 33333.', ['real_estate_appraisal']],
    ['Nomeio o perito grafotécnico Carlos Mendes Prado.', ['handwriting']],
    ['Nomeio o perito Carlos Mendes Prado, engenheiro eletricista.', ['mechanical_electrical']],
    ['Nomeio o perito Carlos Mendes Prado para a dinâmica do acidente de trânsito e a colisão.', ['traffic_accident']],
    ['Nomeio a perita assistente social Ana Paula Ribeiro, CRESS 44444.', ['psychology_social']],
    ['Nomeio o perito Carlos Mendes Prado, cirurgião-dentista, CRO 55555.', ['dentistry']],
    ['Nomeio o perito em informática Carlos Mendes Prado.', ['forensic_it']],
    ['Nomeio a perita fisioterapeuta Ana Paula Ribeiro, CREFITO 66666.', ['physiotherapy']],
  ];

  for (const [text, expected] of cases)
    it(`${expected.join(',')} pela profissão ou assunto`, () => expect(classify(text).specialties).toEqual(expected));

  it('sem especialidade escrita fica a confirmar', () => {
    expect(
      classify('Nomeio o perito Carlos Mendes Prado, CPF 000.000.000-00, e-mail fulano@exemplo.com.').specialties,
    ).toEqual([]);
  });

  it('sem profissão, o assunto decide', () => {
    expect(classify('Nomeio o perito Carlos Mendes Prado para apurar a insalubridade alegada.').specialties).toEqual([
      'occupational_safety',
    ]);
  });

  it('a profissão perto de "perito" vence o assunto', () => {
    expect(
      classify('Nomeio o perito médico Carlos Mendes Prado. Após, prossiga-se na liquidação.').specialties,
    ).toEqual(['medical']);
  });

  it('a profissão longe de "perito" não conta', () => {
    const text = `Nomeio o perito Carlos Mendes Prado. ${'x'.repeat(300)} O contador da vara fará a conta.`;
    expect(classify(text).specialties).toEqual([]);
  });

  it('sigla não casa dentro de outra palavra', () => {
    expect(classify('Nomeio o perito Carlos Mendes Prado em tutela cautelar.').specialties).toEqual([]);
  });
});

describe('expertNames', () => {
  it('lê o nomeado e o registro', () => {
    expect(expertNames('Nomeio como perito o Dr. Carlos Mendes Prado, médico, CRM/SP 11111, para o exame.')).toEqual([
      { name: 'Carlos Mendes Prado', registration: 'CRM/SP 11111', reserve: false },
    ]);
  });

  it('lê o perito nomeado sem registro e não guarda CPF', () => {
    expect(
      expertNames('O perito nomeado, Bruno Teles da Silva, CPF 000.000.000-00, deverá aceitar o encargo.'),
    ).toEqual([{ name: 'Bruno Teles da Silva', reserve: false }]);
  });

  it('lê a lista de reserva depois de "em caso de recusa"', () => {
    const text =
      'Nomeio a perita Ana Paula Ribeiro, CREA 12345/SP. Em caso de recusa, nomeio sucessivamente os peritos ' +
      'Bruno Teles Moura, CREA 23456, e Clara Nunes Dias, CREA 34567. Intimem-se.';
    expect(expertNames(text)).toEqual([
      { name: 'Ana Paula Ribeiro', registration: 'CREA 12345/SP', reserve: false },
      { name: 'Bruno Teles Moura', registration: 'CREA 23456', reserve: true },
      { name: 'Clara Nunes Dias', registration: 'CREA 34567', reserve: true },
    ]);
  });

  it('nome em maiúsculas e acentuado', () => {
    expect(expertNames('NOMEIO COMO PERITA JOANA CONCEIÇÃO ARAÚJO, CRC 22222.')).toEqual([
      { name: 'JOANA CONCEIÇÃO ARAÚJO', registration: 'CRC 22222', reserve: false },
    ]);
  });

  it('sem nome depois do gatilho não inventa nome', () => {
    expect(expertNames('Intime-se o perito nomeado para estimar os honorários.')).toEqual([]);
  });
});

describe('lawyerSides', () => {
  const item = (polos: string[], lawyers: [string, string][]): DjenItem => ({
    id: 1,
    data_disponibilizacao: '2026-11-27',
    siglaTribunal: 'TRT2',
    numero_processo: '00000000020265020001',
    texto: '',
    destinatarios: polos.map((polo, index) => ({ nome: `Parte ${index}`, polo })),
    destinatarioadvogados: lawyers.map(([numero_oab, uf_oab]) => ({
      advogado: { nome: `Advogado ${numero_oab}`, numero_oab, uf_oab },
    })),
  });

  it('oabKey junta UF e número em maiúsculas sem pontuação', () => {
    expect(oabKey({ uf_oab: 'sp', numero_oab: '123.456' })).toBe('SP123456');
    expect(oabKey({ uf_oab: 'RJ', numero_oab: '98-765A' })).toBe('RJ98765A');
  });

  it('um polo só dá o lado dos advogados', () => {
    const sides = lawyerSides([
      item(
        ['A', 'A'],
        [
          ['111', 'SP'],
          ['222', 'SP'],
        ],
      ),
      item(['P'], [['333', 'MG']]),
    ]);
    expect(sides).toEqual(
      new Map([
        ['SP111', 'plaintiff'],
        ['SP222', 'plaintiff'],
        ['MG333', 'defendant'],
      ]),
    );
  });

  it('dois polos não dizem o lado', () => {
    expect(lawyerSides([item(['A', 'P'], [['111', 'SP']])]).size).toBe(0);
  });

  it('lado contraditório entre publicações fica a confirmar', () => {
    expect(lawyerSides([item(['A'], [['111', 'SP']]), item(['P'], [['111', 'SP']])]).size).toBe(0);
  });
});
