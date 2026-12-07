import { Case, CourtPublication, connect, disconnect, syncWorkerIndexes, Tenant } from '@fielddesk/db';
import type { DjenClient, DjenItem } from '@fielddesk/djen';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readCasePublications } from './djen-cases.js';

const now = new Date('2026-11-30T09:00:00.000Z');
const NUMBER = '0000101-11.2026.5.12.0001';

const item = (id: number, day: string, extra: Partial<DjenItem> = {}): DjenItem => ({
  id,
  data_disponibilizacao: day,
  siglaTribunal: 'TRT12',
  nomeOrgao: 'Vara do Trabalho de Blumenau',
  numero_processo: NUMBER.replace(/\D/g, ''),
  tipoComunicacao: 'Intimação',
  texto: '<p>PODER JUDICIÁRIO VARA DO TRABALHO DE BLUMENAU</p><p>DESPACHO Vistos. Defiro o prazo.</p>',
  link: 'https://pje.example/documento',
  ...extra,
});

type ByProcess = Parameters<DjenClient['byProcess']>[0];
const fakeDjen = (items: DjenItem[]) => {
  const calls: ByProcess[] = [];
  const djen: DjenClient = {
    async *search() {},
    async *byProcess(params) {
      calls.push(params);
      yield { items, count: items.length };
    },
  };
  return { djen, calls };
};

const seed = async (document: string, automation: boolean) => {
  const tenant = await Tenant.create({
    name: `Escritório ${document}`,
    document,
    status: 'active',
    ...(automation ? { automationUntil: new Date('2027-01-01T03:00:00.000Z') } : {}),
  });
  await Case.create({
    Tenant: tenant._id,
    processNumber: NUMBER,
    courtType: 'labor',
    serviceType: 'expert_examination',
    phase: 'awaiting_scheduling',
    court: 'TRT12',
    subject: 'Insalubridade',
  });
};

describe('publicações dos processos acompanhados (MVD-04)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await syncWorkerIndexes();
  });
  afterEach(async () => {
    await Promise.all([Case, CourtPublication, Tenant].map((model) => (model as typeof Tenant).deleteMany({})));
  });
  afterAll(async () => {
    await disconnect();
  });

  it('guarda as publicações do processo, com o trecho a partir do ato, e pula a cancelada', async () => {
    await seed('11222333000181', true);
    const { djen, calls } = fakeDjen([
      item(1, '2026-11-19'),
      item(2, '2026-10-26', { data_cancelamento: '2026-10-27' }),
    ]);

    expect(await readCasePublications(djen, now)).toEqual({ processes: 1, read: 2, kept: 1 });
    expect(calls).toEqual([{ processNumber: NUMBER, from: undefined }]);
    const publications = await CourtPublication.find({}).lean();
    expect(publications).toHaveLength(1);
    expect(publications[0]).toMatchObject({
      djenId: 1,
      processNumber: NUMBER,
      day: '2026-11-19',
      kind: 'Intimação',
      orgName: 'Vara do Trabalho de Blumenau',
      summary: 'DESPACHO Vistos. Defiro o prazo.',
      text: 'PODER JUDICIÁRIO VARA DO TRABALHO DE BLUMENAU DESPACHO Vistos. Defiro o prazo.',
      link: 'https://pje.example/documento',
    });
  });

  it('na rodada seguinte pede a partir do dia da última guardada e não duplica', async () => {
    await seed('11222333000181', true);
    await readCasePublications(fakeDjen([item(1, '2026-11-19'), item(3, '2026-09-30')]).djen, now);
    const { djen, calls } = fakeDjen([item(1, '2026-11-19'), item(4, '2026-11-28')]);

    expect(await readCasePublications(djen, now)).toEqual({ processes: 1, read: 2, kept: 1 });
    expect(calls).toEqual([{ processNumber: NUMBER, from: '2026-11-19' }]);
    expect(await CourtPublication.countDocuments({})).toBe(3);
  });

  it('o mesmo processo em dois escritórios é pedido uma vez; sem o módulo, nenhuma', async () => {
    await seed('11222333000181', false);
    const none = fakeDjen([]);
    expect(await readCasePublications(none.djen, now)).toEqual({ processes: 0, read: 0, kept: 0 });
    expect(none.calls).toHaveLength(0);

    await seed('22333444000181', true);
    await seed('33444555000181', true);
    const once = fakeDjen([]);
    await readCasePublications(once.djen, now);
    expect(once.calls).toHaveLength(1);
  });
});
