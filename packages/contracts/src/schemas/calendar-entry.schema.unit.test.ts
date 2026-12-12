import { describe, expect, it } from 'vitest';
import { externalCalendarItems } from './calendar-entry.schema.js';

const objectId = '6a1f0c3e9b2d4e5f60718293';

describe('externalCalendarItems', () => {
  const summaries = new Map([
    [
      'case-1',
      {
        processNumber: '0001234-56.2026.5.02.0001',
        subject: 'Insalubridade',
        plaintiff: 'Maria da Silva',
        defendant: 'Indústria Exemplo Ltda.',
      },
    ],
  ]);

  it('builds the appointment with type, title, process, parties, notes and location', () => {
    const [item] = externalCalendarItems({
      appointments: [
        {
          id: objectId,
          type: 'inspection',
          title: 'Vistoria na fábrica',
          start: new Date('2026-11-10T12:00:00.000Z'),
          end: new Date('2026-11-10T13:30:00.000Z'),
          location: 'Av. Industrial, 1500; galpão 2',
          notes: 'Levar decibelímetro',
          caseId: 'case-1',
          status: 'scheduled',
        },
      ],
      deadlines: [],
      summaries,
    });
    expect(item).toEqual({
      kind: 'appointment',
      key: `appointment${objectId}`,
      id: objectId,
      title: 'Vistoria na fábrica',
      description:
        'Tipo: Vistoria\nTítulo: Vistoria na fábrica\nProcesso: 0001234-56.2026.5.02.0001\nPartes: Maria da Silva × Indústria Exemplo Ltda.\nObservações: Levar decibelímetro',
      location: 'Av. Industrial, 1500; galpão 2',
      start: new Date('2026-11-10T12:00:00.000Z'),
      end: new Date('2026-11-10T13:30:00.000Z'),
      done: false,
    });
  });

  it('builds the deadline as a day, titled "Prazo:", with no location', () => {
    const [item] = externalCalendarItems({
      appointments: [],
      deadlines: [{ id: objectId, title: 'Entrega do laudo', dueDate: '2026-11-30', caseId: 'case-1' }],
      summaries: new Map([['case-1', { processNumber: '0001234-56.2026.5.02.0001', subject: 'Insalubridade' }]]),
    });
    expect(item).toEqual({
      kind: 'deadline',
      key: `deadline${objectId}`,
      id: objectId,
      title: 'Prazo: Entrega do laudo',
      description: 'Tipo: Prazo\nTítulo: Entrega do laudo\nProcesso: 0001234-56.2026.5.02.0001',
      day: '2026-11-30',
      done: false,
    });
  });

  it('marks the done appointment and leaves out the process line without a case', () => {
    const [item] = externalCalendarItems({
      appointments: [
        {
          id: objectId,
          type: 'meeting',
          title: 'Reunião com o advogado',
          start: new Date('2026-11-10T12:00:00.000Z'),
          end: new Date('2026-11-10T13:00:00.000Z'),
          status: 'done',
        },
      ],
      deadlines: [],
      summaries,
    });
    expect(item).toMatchObject({ done: true, description: 'Tipo: Reunião\nTítulo: Reunião com o advogado' });
    expect(item).not.toHaveProperty('location');
  });
});
