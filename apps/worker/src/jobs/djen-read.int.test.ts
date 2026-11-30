import {
  CourtDivision,
  connect,
  DjenPublication,
  DjenReadDay,
  disconnect,
  ProspectProcess,
  syncWorkerIndexes,
} from '@ethica/db';
import { DjenBlockedError, type DjenClient, type DjenItem, type DjenPage, DjenRetryableError } from '@ethica/djen';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DJEN_PHRASES, readDjen } from './djen-read.js';

// 09:00 UTC = 06:00 in Brasília: the run reads 2026-11-29.
const now = new Date('2026-11-30T09:00:00.000Z');
const DAY = '2026-11-29';
const NUMBER = '0000101-11.2026.5.12.0001';
const ORG = 'Vara do Trabalho de Blumenau';

const item = (id: number, texto: string, extra: Partial<DjenItem> = {}): DjenItem => ({
  id,
  data_disponibilizacao: DAY,
  siglaTribunal: 'TRT12',
  idOrgao: 501,
  nomeOrgao: ORG,
  numero_processo: NUMBER.replace(/\D/g, ''),
  numeroprocessocommascara: NUMBER,
  nomeClasse: 'ATOrd',
  tipoComunicacao: 'Intimação',
  texto,
  status: 'P',
  destinatarios: [{ nome: 'Parte Autora Exemplo', polo: 'A' }],
  destinatarioadvogados: [{ advogado: { nome: 'Advogada Exemplo', numero_oab: '1001', uf_oab: 'SC' } }],
  ...extra,
});
const NOMINATION = item(1, '<p>Nomeio perito o engenheiro Fulano Exemplo, CREA-SC 123, para a perícia.</p>');
const IRRELEVANT = item(2, '<p>Intimação para a audiência de conciliação.</p>');

type Search = Parameters<DjenClient['search']>[0];
// Fake DJEN: answers each search with the pages (or the error) of the function; records the calls.
const fakeDjen = (answer: (params: Search) => DjenPage[] | Error) => {
  const calls: Search[] = [];
  const djen: DjenClient = {
    async *search(params) {
      calls.push(params);
      const pages = answer(params);
      if (pages instanceof Error) throw pages;
      yield* pages;
    },
  };
  return { djen, calls };
};
const page = (items: DjenItem[], count = items.length): DjenPage[] => [{ items, count }];
const sleeps: number[] = [];
const run = (djen: DjenClient, at = now, courts = ['TRT12']) =>
  readDjen({ djen, courts, sleep: async (ms) => void sleeps.push(ms) }, at);
// Marks the first run as done, so the test reads only yesterday.
const pastRun = () => DjenReadDay.create({ day: '2026-11-28', status: 'done', startedAt: now });

describe('leitura diária do DJEN (prospecção, etapa 3)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await syncWorkerIndexes();
    await CourtDivision.createIndexes();
  });
  afterEach(async () => {
    sleeps.length = 0;
    await Promise.all(
      [CourtDivision, DjenPublication, DjenReadDay, ProspectProcess].map((model) =>
        (model as typeof DjenReadDay).deleteMany({}),
      ),
    );
  });
  afterAll(async () => {
    await disconnect();
  });

  it('grava só a relevante, uma vez mesmo vinda por duas frases, e agrupa no processo com o prazo', async () => {
    await pastRun();
    const { djen, calls } = fakeDjen(({ text }) =>
      text === 'nomeio perito' || text === 'perícia' ? page([NOMINATION, IRRELEVANT]) : page([]),
    );
    const result = await run(djen);

    expect(calls).toHaveLength(DJEN_PHRASES.length);
    expect(new Set(calls.map((call) => call.day))).toEqual(new Set([DAY]));
    expect(result).toMatchObject({ day: DAY, status: 'done', withoutDivision: 0 });
    expect(result.courts).toEqual([{ court: 'TRT12', read: 2, kept: 1, capped: false, failed: false }]);
    const publications = await DjenPublication.find({}).lean();
    expect(publications).toHaveLength(1);
    expect(publications[0]).toMatchObject({
      djenId: 1,
      processNumber: NUMBER,
      orgId: 501,
      day: DAY,
      stages: ['nomination'],
      text: 'Nomeio perito o engenheiro Fulano Exemplo, CREA-SC 123, para a perícia.',
      parties: [{ name: 'Parte Autora Exemplo', side: 'plaintiff' }],
      lawyers: [{ name: 'Advogada Exemplo', oab: '1001', state: 'SC', side: 'plaintiff' }],
    });
    const process = await ProspectProcess.findOne({ processNumber: NUMBER }).lean();
    expect(process).toMatchObject({ court: 'TRT12', orgName: ORG, lastDay: DAY });
    expect(process?.stages).toMatchObject([
      { stage: 'nomination', day: DAY, closesOn: '2026-12-14', cancelled: false },
    ]);
    expect(process?.CourtDivision?.toString()).toBe(publications[0]?.CourtDivision?.toString());
  });

  it('cria a vara pela cidade do órgão e a reaproveita pelo id do órgão na vez seguinte', async () => {
    await pastRun();
    const first = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([NOMINATION]) : page([])));
    await run(first.djen);
    const divisions = await CourtDivision.find({}).lean();
    expect(divisions).toHaveLength(1);
    expect(divisions[0]).toMatchObject({
      courtType: 'labor',
      court: 'TRT12',
      state: 'SC',
      city: 'Blumenau',
      name: ORG,
      djenOrgIds: [501],
    });
    expect(divisions[0]?.ibgeCode).toBeTypeOf('number');

    // Another organ id with the same name in the same city joins the same division.
    const other = item(3, NOMINATION.texto, { idOrgao: 777, numeroprocessocommascara: '0000202-22.2026.5.12.0001' });
    const second = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([other]) : page([])));
    await run(second.djen, new Date('2026-12-01T09:00:00.000Z'));
    const after = await CourtDivision.find({}).lean();
    expect(after).toHaveLength(1);
    expect(after[0]?.djenOrgIds).toEqual([501, 777]);
  });

  it('órgão sem cidade reconhecível fica sem vara e o dia conta', async () => {
    await pastRun();
    const orphan = item(4, NOMINATION.texto, { idOrgao: 9, nomeOrgao: 'Gabinete da Desembargadora Exemplo' });
    const { djen } = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([orphan]) : page([])));
    const result = await run(djen);
    expect(result.withoutDivision).toBe(1);
    expect(await CourtDivision.countDocuments({})).toBe(0);
    expect((await DjenPublication.findOne({ djenId: 4 }).lean())?.orgName).toBe('Gabinete da Desembargadora Exemplo');
  });

  it('403 bloqueia o dia na hora, sem gravar nada nem tentar os outros tribunais', async () => {
    await pastRun();
    const { djen, calls } = fakeDjen(() => new DjenBlockedError('DJEN recusou o IP (403)'));
    const result = await run(djen, now, ['TRT12', 'TRT24']);
    expect(result).toMatchObject({ day: DAY, status: 'blocked' });
    expect(calls).toHaveLength(1);
    expect(await DjenPublication.countDocuments({})).toBe(0);
    expect(await ProspectProcess.countDocuments({})).toBe(0);
  });

  it('a primeira execução lê os 15 dias anteriores e ontem; a seguinte, depois de um dia parcial, só ontem', async () => {
    const first = fakeDjen(() => page([]));
    await run(first.djen);
    const days = [...new Set(first.calls.map((call) => call.day))].sort();
    expect(days).toHaveLength(16);
    expect(days[0]).toBe('2026-11-14');
    expect(days.at(-1)).toBe(DAY);

    await DjenReadDay.updateOne({ day: DAY }, { $set: { status: 'partial' } });
    const next = fakeDjen(() => page([]));
    await run(next.djen, new Date('2026-12-01T09:00:00.000Z'));
    expect(new Set(next.calls.map((call) => call.day))).toEqual(new Set(['2026-11-30']));
  });

  it('count no teto marca o tribunal como capped e o dia como parcial', async () => {
    await pastRun();
    const { djen } = fakeDjen(({ text }) => (text === 'perícia' ? page([IRRELEVANT], 10_000) : page([])));
    const result = await run(djen);
    expect(result.status).toBe('partial');
    expect(result.courts[0]).toMatchObject({ court: 'TRT12', capped: true, failed: false });
  });

  it('erro transitório tenta de novo com espera crescente; esgotado, o tribunal falha e o próximo segue', async () => {
    await pastRun();
    let flaky = 0;
    const { djen } = fakeDjen(({ court, text }) => {
      if (court === 'TRT24') return new DjenRetryableError('DJEN respondeu 500');
      if (text === 'nomeio perito' && flaky++ === 0) return new DjenRetryableError('DJEN respondeu 429');
      return text === 'nomeio perito' ? page([NOMINATION]) : page([]);
    });
    const result = await run(djen, now, ['TRT12', 'TRT24']);
    expect(result.status).toBe('partial');
    expect(result.courts).toEqual([
      { court: 'TRT12', read: 1, kept: 1, capped: false, failed: false },
      { court: 'TRT24', read: 0, kept: 0, capped: false, failed: true },
    ]);
    expect(sleeps).toEqual([5_000, 5_000, 30_000, 120_000]);
  });

  it('cancelamento numa releitura marca a etapa como cancelada, sem apagá-la', async () => {
    await pastRun();
    const first = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([NOMINATION]) : page([])));
    await run(first.djen);
    const cancelled = {
      ...NOMINATION,
      status: 'C',
      data_cancelamento: '30/11/2026 10:00',
      motivo_cancelamento: 'Erro',
    };
    const second = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([cancelled]) : page([])));
    await run(second.djen, new Date('2026-12-01T09:00:00.000Z'));

    const publication = await DjenPublication.findOne({ djenId: 1 }).lean();
    expect(publication?.cancelReason).toBe('Erro');
    expect(publication?.cancelledAt).toBeInstanceOf(Date);
    const process = await ProspectProcess.findOne({ processNumber: NUMBER }).lean();
    expect(process?.stages).toMatchObject([{ stage: 'nomination', cancelled: true }]);
  });

  it('apaga publicações e processos de mais de 90 dias', async () => {
    await pastRun();
    const old = item(9, NOMINATION.texto, {
      data_disponibilizacao: '2026-08-01',
      numeroprocessocommascara: '0000909-99.2026.5.12.0001',
    });
    const seed = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([old]) : page([])));
    await readDjen({ djen: seed.djen, courts: ['TRT12'], days: ['2026-08-01'] }, new Date('2026-08-02T09:00:00Z'));
    expect(await ProspectProcess.countDocuments({})).toBe(1);

    const { djen } = fakeDjen(({ text }) => (text === 'nomeio perito' ? page([NOMINATION]) : page([])));
    await run(djen);
    expect(await DjenPublication.find({}).distinct('djenId')).toEqual([1]);
    expect(await ProspectProcess.find({}).distinct('processNumber')).toEqual([NUMBER]);
  });
});
