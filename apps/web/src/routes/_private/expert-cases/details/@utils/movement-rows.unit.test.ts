import { describe, expect, it } from 'vitest';
import { courtMovementRows, movementRows } from './movement-rows.js';

const movement = (key: string, code: number, at: string, name = `M${code}`, complement?: string) => ({
  key,
  code,
  name,
  at,
  complements: complement ? [{ code: 4, name: complement, value: complement === 'Alvará' ? 73 : 1 }] : [],
});

describe('movimentos do tribunal sem ruído (SGD-08)', () => {
  it('tira o decurso, junta publicação e disponibilização e agrupa o mesmo documento do dia', () => {
    const rows = courtMovementRows([
      movement('d', 1051, '2026-10-23T00:02:00Z'),
      movement('p', 92, '2026-10-26T02:35:00Z', 'Publicação'),
      movement('v', 1061, '2026-10-26T02:35:00Z', 'Disponibilização no Diário da Justiça Eletrônico'),
      movement('a1', 60, '2022-02-21T10:00:00Z', 'Expedição de documento', 'Alvará'),
      movement('a2', 60, '2022-02-21T11:00:00Z', 'Expedição de documento', 'Alvará'),
      movement('o', 60, '2022-02-21T12:00:00Z', 'Expedição de documento', 'Outros documentos'),
      movement('s', 272, '2022-01-01T10:00:00Z', 'Suspensão'),
    ]);
    expect(rows.map((row) => [row.key, row.count, row.rule])).toEqual([
      ['p', 1, false],
      ['a1', 2, true],
      ['o', 1, false],
      ['s', 1, true],
    ]);
  });
});

describe('Movimentações com as três origens (MVD-01)', () => {
  it('junta por data, da mais nova para a mais antiga, e diz a origem de cada linha', () => {
    const rows = movementRows([{ id: 'm1', type: 'report_filed', data: '2026-10-20', notes: 'Protocolo 123' }], {
      movements: [
        movement('late', 11010, '2026-10-26T18:00:00Z', 'Mero expediente'),
        movement('s', 272, '2026-09-01T10:00:00Z', 'Suspensão'),
      ],
      publications: [
        {
          id: 'p1',
          day: '2026-10-26',
          kind: 'Intimação',
          orgName: 'Vara do Trabalho',
          summary: 'DESPACHO Vistos.',
          text: 'Cabeçalho. DESPACHO Vistos.',
        },
      ],
    });
    expect(rows.map((row) => [row.origin, row.title, row.description])).toEqual([
      ['gazette', 'Intimação', 'DESPACHO Vistos.'],
      ['court', 'Mero expediente', ''],
      ['manual', 'Entrega do laudo', 'Protocolo 123'],
      ['court', 'Suspensão', ''],
    ]);
    expect(rows[3]?.rule).toBe(true);
  });

  it('sem a linha do tempo do tribunal, só as lançadas à mão', () => {
    expect(movementRows([{ id: 'm1', type: 'report_filed', data: '2026-10-20' }])).toHaveLength(1);
  });
});
