import {
  CourtDivision,
  connect,
  DjenPublication,
  DjenReadDay,
  disconnect,
  Lead,
  newObjectId,
  ProspectArea,
  ProspectProcess,
  syncWorkerIndexes,
  Tenant,
  User,
  WorkerJob,
} from '@fielddesk/db';
import { DjenBlockedError, type DjenClient, type DjenItem, type DjenPage, DjenRetryableError } from '@fielddesk/djen';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DJEN_PHRASES, planDjenRead, readDjenCourt } from './djen-read.js';

// 09:00 UTC = 06:00 in Brasília: the plan of 2026-11-30 reads 2026-11-29.
const now = new Date('2026-11-30T09:00:00.000Z');

// An office with the complete package until the given instant (AD-329).
const office = async (prospectingUntil = new Date('2026-12-31T03:00:00.000Z')) =>
  (await Tenant.create({ name: 'Escritório', document: '11222333000181', status: 'active', prospectingUntil }))._id;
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
    async *byProcess() {},
  };
  return { djen, calls };
};
const page = (items: DjenItem[], count = items.length): DjenPage[] => [{ items, count }];
const onNomination = (items: DjenItem[]) => (params: Search) =>
  params.text === 'nomeio perito' ? page(items) : page([]);
const sleeps: number[] = [];
const read = (djen: DjenClient, court = 'TRT12', day = DAY, at = now) =>
  readDjenCourt({ djen, sleep: async (ms) => void sleeps.push(ms) }, { court, day }, at);

describe('leitura do DJEN (prospecção, etapa 3)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await syncWorkerIndexes();
    await CourtDivision.createIndexes();
  });
  afterEach(async () => {
    sleeps.length = 0;
    await Promise.all(
      [CourtDivision, DjenPublication, DjenReadDay, Lead, ProspectArea, ProspectProcess, Tenant, User, WorkerJob].map(
        (model) => (model as typeof DjenReadDay).deleteMany({}),
      ),
    );
  });
  afterAll(async () => {
    await disconnect();
  });

  describe('um tribunal num dia', () => {
    it('grava só a relevante, uma vez mesmo vinda por duas frases, e agrupa no processo com o prazo', async () => {
      const { djen, calls } = fakeDjen(({ text }) =>
        text === 'nomeio perito' || text === 'perícia' ? page([NOMINATION, IRRELEVANT]) : page([]),
      );
      const entry = await read(djen);

      expect(calls).toHaveLength(DJEN_PHRASES.length);
      expect(entry).toMatchObject({ court: 'TRT12', status: 'done', read: 2, kept: 1, capped: false });
      const day = await DjenReadDay.findOne({ day: DAY }).lean();
      expect(day?.courts).toMatchObject([{ court: 'TRT12', status: 'done', read: 2, kept: 1, withoutDivision: 0 }]);
      const publications = await DjenPublication.find({}).lean();
      expect(publications).toHaveLength(1);
      expect(publications[0]).toMatchObject({
        djenId: 1,
        processNumber: NUMBER,
        orgId: 501,
        day: DAY,
        stages: ['nomination'],
        text: 'Nomeio perito o engenheiro Fulano Exemplo, CREA-SC 123, para a perícia.',
        experts: [{ name: 'Fulano Exemplo', keys: ['fulano exemplo'] }],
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

    it('cria a vara pela cidade; outro órgão com o mesmo nome entra nela', async () => {
      await read(fakeDjen(onNomination([NOMINATION])).djen);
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

      const other = item(3, NOMINATION.texto, { idOrgao: 777, numeroprocessocommascara: '0000202-22.2026.5.12.0001' });
      await read(fakeDjen(onNomination([other])).djen, 'TRT12', '2026-11-30');
      const after = await CourtDivision.find({}).lean();
      expect(after).toHaveLength(1);
      expect(after[0]?.djenOrgIds).toEqual([501, 777]);
    });

    it('na leitura seguinte o órgão já ligado acha a vara pelo id, mesmo com outro nome', async () => {
      await read(fakeDjen(onNomination([NOMINATION])).djen);
      const [division] = await CourtDivision.find({}).lean();
      // The DJEN renamed the organ: by the city path it would be a new division.
      const renamed = item(5, NOMINATION.texto, { nomeOrgao: '1ª Vara do Trabalho de Gaspar' });
      await read(fakeDjen(onNomination([renamed])).djen, 'TRT12', '2026-11-30');
      expect(await CourtDivision.countDocuments({})).toBe(1);
      expect((await DjenPublication.findOne({ djenId: 5 }).lean())?.CourtDivision?.toString()).toBe(
        division?._id.toString(),
      );
    });

    it('vara do mesmo nome e cidade de outro tribunal não junta; a cadastrada sem tribunal junta', async () => {
      const place = { state: 'SC' as const, city: 'Blumenau', name: ORG };
      await CourtDivision.create({ ...place, courtType: 'civil', court: 'TJSC' });
      const entry = await read(fakeDjen(onNomination([NOMINATION])).djen);
      expect(entry.withoutDivision).toBe(1);
      expect((await CourtDivision.findOne({}).lean())?.djenOrgIds).toEqual([]);

      await CourtDivision.deleteMany({});
      const byHand = await CourtDivision.create({ ...place, courtType: 'labor' });
      await read(fakeDjen(onNomination([NOMINATION])).djen, 'TRT12', '2026-11-30');
      expect((await CourtDivision.findById(byHand._id).lean())?.djenOrgIds).toEqual([501]);
    });

    it('órgão sem cidade reconhecível fica sem vara e o dia conta', async () => {
      const orphan = item(4, NOMINATION.texto, { idOrgao: 9, nomeOrgao: 'Gabinete da Desembargadora Exemplo' });
      const entry = await read(fakeDjen(onNomination([orphan])).djen);
      expect(entry.withoutDivision).toBe(1);
      expect(await CourtDivision.countDocuments({})).toBe(0);
      expect((await DjenPublication.findOne({ djenId: 4 }).lean())?.orgName).toBe('Gabinete da Desembargadora Exemplo');
    });

    it('403 marca o tribunal como bloqueado sem gravar nem repetir; na mesma hora os outros nem consultam', async () => {
      const blocked = fakeDjen(() => new DjenBlockedError('DJEN recusou o IP (403)'));
      expect(await read(blocked.djen)).toMatchObject({ status: 'blocked' });
      expect(blocked.calls).toHaveLength(1);
      expect(await DjenPublication.countDocuments({})).toBe(0);
      expect(await ProspectProcess.countDocuments({})).toBe(0);

      const next = fakeDjen(onNomination([NOMINATION]));
      expect(await read(next.djen, 'TRT24', DAY, new Date(now.getTime() + 30 * 60_000))).toMatchObject({
        status: 'blocked',
      });
      expect(next.calls).toHaveLength(0);
      // An hour later the next job tries again.
      expect(await read(next.djen, 'TRT24', DAY, new Date(now.getTime() + 2 * 3_600_000))).toMatchObject({
        status: 'done',
      });
    });

    it('o job que pula pelo bloqueio não renova a pausa: só o 403 real conta', async () => {
      await read(fakeDjen(() => new DjenBlockedError('DJEN recusou o IP (403)')).djen);
      const skipped = fakeDjen(onNomination([NOMINATION]));
      await read(skipped.djen, 'TRT24', DAY, new Date(now.getTime() + 50 * 60_000));
      expect(skipped.calls).toHaveLength(0);

      // 70 minutes after the real 403 the next job asks again, even with a skip 20 minutes ago.
      const probe = fakeDjen(onNomination([NOMINATION]));
      expect(await read(probe.djen, 'TJSC', DAY, new Date(now.getTime() + 70 * 60_000))).toMatchObject({
        status: 'done',
      });
      expect(probe.calls).toHaveLength(DJEN_PHRASES.length);
    });

    it('erro transitório tenta de novo com espera crescente; esgotado, marca falha e devolve o erro para a fila', async () => {
      let flaky = 0;
      const { djen } = fakeDjen(({ text }) => {
        if (text === 'nomeio perito' && flaky++ === 0) return new DjenRetryableError('DJEN respondeu 429');
        return onNomination([NOMINATION])({ court: 'TRT12', text, day: DAY });
      });
      expect(await read(djen)).toMatchObject({ status: 'done', kept: 1 });
      expect(sleeps).toEqual([5_000]);

      sleeps.length = 0;
      const down = fakeDjen(() => new DjenRetryableError('DJEN respondeu 500'));
      await expect(read(down.djen, 'TRT24')).rejects.toBeInstanceOf(DjenRetryableError);
      expect(sleeps).toEqual([5_000, 30_000, 120_000]);
      const day = await DjenReadDay.findOne({ day: DAY }).lean();
      expect(day?.courts.map(({ court, status }) => [court, status])).toEqual([
        ['TRT12', 'done'],
        ['TRT24', 'unavailable'],
      ]);
    });

    it('DJEN fora do ar depois das tentativas: por 30 minutos os outros tribunais nem consultam', async () => {
      const down = fakeDjen(() => new DjenRetryableError('DJEN respondeu 500'));
      await expect(read(down.djen, 'TRT24')).rejects.toBeInstanceOf(DjenRetryableError);

      const next = fakeDjen(onNomination([NOMINATION]));
      expect(await read(next.djen, 'TRT12', DAY, new Date(now.getTime() + 10 * 60_000))).toMatchObject({
        status: 'unavailable',
        readAt: now,
      });
      expect(next.calls).toHaveLength(0);
      // A skip 20 minutes later keeps the time of the real outage, so it never extends the pause.
      await read(next.djen, 'TJSC', DAY, new Date(now.getTime() + 20 * 60_000));
      expect(next.calls).toHaveLength(0);
      const probe = fakeDjen(onNomination([NOMINATION]));
      expect(await read(probe.djen, 'TJSP', DAY, new Date(now.getTime() + 35 * 60_000))).toMatchObject({
        status: 'done',
      });
      expect(probe.calls).toHaveLength(DJEN_PHRASES.length);
    });

    it('erro inesperado não pausa os outros tribunais', async () => {
      await expect(read(fakeDjen(() => new SyntaxError('Unexpected token')).djen)).rejects.toBeInstanceOf(SyntaxError);
      const next = fakeDjen(onNomination([NOMINATION]));
      expect(await read(next.djen, 'TRT24', DAY, new Date(now.getTime() + 60_000))).toMatchObject({ status: 'done' });
      expect(next.calls).toHaveLength(DJEN_PHRASES.length);
    });

    it('número com e sem máscara é o mesmo processo', async () => {
      const masked = item(11, NOMINATION.texto);
      const digits = item(12, '<p>Laudo pericial juntado aos autos.</p>', { numeroprocessocommascara: undefined });
      await read(fakeDjen(onNomination([masked, digits])).djen);
      expect(await ProspectProcess.find({}).distinct('processNumber')).toEqual([NUMBER]);
      expect(await DjenPublication.find({}).distinct('processNumber')).toEqual([NUMBER]);
    });

    it('a leitura de um dia mais antigo não troca órgão, tribunal, vara e classe do processo', async () => {
      await read(fakeDjen(onNomination([NOMINATION])).djen);
      const before = await ProspectProcess.findOne({ processNumber: NUMBER }).lean();
      const older = item(13, '<p>Nomeio perita a engenheira Beltrana Exemplo para a perícia.</p>', {
        idOrgao: 9,
        nomeOrgao: 'Gabinete da Desembargadora Exemplo',
        nomeClasse: 'RO',
      });
      await read(fakeDjen(onNomination([older])).djen, 'TRT12', '2026-11-20');
      const after = await ProspectProcess.findOne({ processNumber: NUMBER }).lean();
      expect(after).toMatchObject({ court: 'TRT12', orgName: ORG, className: 'ATOrd', lastDay: DAY });
      expect(after?.CourtDivision?.toString()).toBe(before?.CourtDivision?.toString());
      expect(after?.stages.map(({ day }) => day).sort()).toEqual(['2026-11-20', DAY]);
    });

    it('status diferente de P sem data de cancelamento não cancela', async () => {
      await read(fakeDjen(onNomination([{ ...NOMINATION, status: 'X' }])).djen);
      expect((await DjenPublication.findOne({ djenId: 1 }).lean())?.cancelledAt).toBeUndefined();
      const process = await ProspectProcess.findOne({ processNumber: NUMBER }).lean();
      expect(process?.stages).toMatchObject([{ stage: 'nomination', cancelled: false }]);
    });

    it('erro inesperado falha só este tribunal', async () => {
      const broken = fakeDjen(() => new SyntaxError('Unexpected token < in JSON'));
      await expect(read(broken.djen)).rejects.toBeInstanceOf(SyntaxError);
      expect((await DjenReadDay.findOne({ day: DAY }).lean())?.courts).toMatchObject([
        { court: 'TRT12', status: 'failed' },
      ]);
    });

    it('count no teto marca o tribunal como capped', async () => {
      const { djen } = fakeDjen(({ text }) => (text === 'perícia' ? page([IRRELEVANT], 10_000) : page([])));
      expect(await read(djen)).toMatchObject({ status: 'done', capped: true });
    });

    it('cancelamento numa releitura marca a etapa como cancelada, sem apagá-la', async () => {
      await read(fakeDjen(onNomination([NOMINATION])).djen);
      const cancelled = {
        ...NOMINATION,
        status: 'C',
        data_cancelamento: '30/11/2026 10:00',
        motivo_cancelamento: 'Erro',
      };
      await read(fakeDjen(onNomination([cancelled])).djen);

      const publication = await DjenPublication.findOne({ djenId: 1 }).lean();
      expect(publication?.cancelReason).toBe('Erro');
      expect(publication?.cancelledAt).toBeInstanceOf(Date);
      const process = await ProspectProcess.findOne({ processNumber: NUMBER }).lean();
      expect(process?.stages).toMatchObject([{ stage: 'nomination', cancelled: true }]);
    });
  });

  describe('plano do dia', () => {
    const planned = async () =>
      (await WorkerJob.find({ kind: 'djen_read_court' }).lean()).map(
        ({ payload }) => `${payload?.court}:${payload?.day}`,
      );

    it('tribunal que nunca leu recebe os 15 dias anteriores e ontem; o que já leu, só os dias que faltam', async () => {
      await planDjenRead(now, ['TRT12', 'TRT24']);
      const first = await planned();
      expect(first).toHaveLength(32);
      expect(first).toContain('TRT12:2026-11-14');
      expect(first).toContain('TRT24:2026-11-29');

      // TRT12 read the whole window; TRT24 read all but one day, which failed.
      const readAt = new Date();
      for (const job of await WorkerJob.find({ kind: 'djen_read_court' }).lean()) {
        const { court, day } = job.payload as { court: string; day: string };
        const status = court === 'TRT24' && day === '2026-11-20' ? 'failed' : 'done';
        await DjenReadDay.updateOne({ day }, { $push: { courts: { court, status, readAt } } }, { upsert: true });
      }
      await WorkerJob.updateMany({}, { $set: { status: 'done' } });
      await planDjenRead(new Date('2026-12-01T09:00:00.000Z'), ['TRT12', 'TRT24']);
      const second = (await planned()).filter((key) => !first.includes(key));
      expect(second.sort()).toEqual(['TRT12:2026-11-30', 'TRT24:2026-11-30']);
      // The failed day of TRT24 is planned again (a new job of the new plan).
      expect(await WorkerJob.countDocuments({ kind: 'djen_read_court', status: 'queued' })).toBe(3);
    });

    it('não planeja de novo um tribunal e dia que ainda está na fila', async () => {
      await planDjenRead(now, ['TRT12']);
      await planDjenRead(new Date('2026-12-01T09:00:00.000Z'), ['TRT12']);
      const keys = await planned();
      expect(keys).toHaveLength(17);
      expect(new Set(keys).size).toBe(17);
    });

    it('cada tribunal e dia é uma tentativa só: o plano do dia seguinte é que repete', async () => {
      await planDjenRead(now, ['TRT12']);
      const jobs = await WorkerJob.find({ kind: 'djen_read_court' }).lean();
      expect(jobs.map(({ maxAttempts }) => maxAttempts)).toEqual(Array(16).fill(1));
    });

    it('a retenção não apaga a publicação antiga de um processo ainda vivo', async () => {
      await read(fakeDjen(onNomination([item(8, NOMINATION.texto)])).djen, 'TRT12', '2026-08-01');
      await read(fakeDjen(onNomination([NOMINATION])).djen);
      await planDjenRead(now, []);
      expect((await DjenPublication.find({}).distinct('djenId')).sort()).toEqual([1, 8]);
      expect(await ProspectProcess.find({}).distinct('processNumber')).toEqual([NUMBER]);
    });

    it('apaga publicações e processos de mais de 90 dias', async () => {
      const old = item(9, NOMINATION.texto, { numeroprocessocommascara: '0000909-99.2026.5.12.0001' });
      await read(fakeDjen(onNomination([old])).djen, 'TRT12', '2026-08-01');
      await read(fakeDjen(onNomination([NOMINATION])).djen);
      await planDjenRead(now, []);
      expect(await DjenPublication.find({}).distinct('djenId')).toEqual([1]);
      expect(await ProspectProcess.find({}).distinct('processNumber')).toEqual([NUMBER]);
    });

    it('sem área não enfileira nada; com uma área em Florianópolis de 50 km, só TRT12 e TJSC', async () => {
      expect((await planDjenRead(now)).jobs).toBe(0);
      const tenant = await office();
      const area = (
        User: ReturnType<typeof newObjectId>,
        ibgeCode: number,
        state: 'RJ' | 'SC',
        city: string,
        lat: number,
        lng: number,
      ) =>
        ProspectArea.create({
          Tenant: tenant,
          User,
          kind: 'radius',
          ibgeCode,
          state,
          city,
          location: { lat, lng },
          radiusKm: 50,
          specialties: ['medical'],
        });
      const person = (active: boolean) =>
        User.create({
          name: 'Perita',
          email: `djen-${active}@x.com`,
          Tenant: tenant,
          role: ['admin'],
          practice: 'court_expert',
          active,
        });
      // The area of an inactive person does not count.
      await area((await person(false))._id, 3304557, 'RJ', 'Rio de Janeiro', -22.9068, -43.1729);
      await area((await person(true))._id, 4205407, 'SC', 'Florianópolis', -27.5954, -48.548);
      await planDjenRead(now);
      expect(new Set((await planned()).map((key) => key.split(':')[0]))).toEqual(new Set(['TRT12', 'TJSC']));
    });

    it('uma área do estado inteiro lê os tribunais do estado', async () => {
      const tenant = await office();
      const user = await User.create({
        name: 'Perita',
        email: 'djen-state@x.com',
        Tenant: tenant,
        role: ['admin'],
        practice: 'court_expert',
        active: true,
      });
      await ProspectArea.create({
        Tenant: tenant,
        User: user._id,
        kind: 'state',
        state: 'SC',
        specialties: ['medical'],
      });
      await planDjenRead(now);
      expect(new Set((await planned()).map((key) => key.split(':')[0]))).toEqual(new Set(['TRT12', 'TJSC']));
    });

    it('área de escritório com o pacote vencido não conta (AD-329)', async () => {
      const tenant = await office(new Date('2026-11-29T03:00:00.000Z'));
      const user = await User.create({
        name: 'Perita',
        email: 'djen-expired@x.com',
        Tenant: tenant,
        role: ['admin'],
        practice: 'court_expert',
        active: true,
      });
      await ProspectArea.create({
        Tenant: tenant,
        User: user._id,
        kind: 'state',
        state: 'SC',
        specialties: ['medical'],
      });
      expect((await planDjenRead(now)).jobs).toBe(0);
    });

    it('a retenção guarda o processo com oportunidade aberta e leva o sem oportunidade', async () => {
      const other = item(9, NOMINATION.texto, { numeroprocessocommascara: '0000909-99.2026.5.12.0001' });
      await read(fakeDjen(onNomination([item(8, NOMINATION.texto)])).djen, 'TRT12', '2026-08-01');
      await read(fakeDjen(onNomination([other])).djen, 'TRT12', '2026-08-01');
      await Lead.create({ Tenant: newObjectId(), processNumber: NUMBER, status: 'analyzing' });
      await planDjenRead(now, []);
      expect(await ProspectProcess.find({}).distinct('processNumber')).toEqual([NUMBER]);
      expect(await DjenPublication.find({}).distinct('djenId')).toEqual([8]);
    });

    it('oportunidade descartada há mais de 90 dias sai com o processo', async () => {
      await read(fakeDjen(onNomination([NOMINATION])).djen, 'TRT12', '2026-08-01');
      await Lead.create({
        Tenant: newObjectId(),
        processNumber: NUMBER,
        status: 'discarded',
        discardedAt: new Date('2026-08-30T09:00:00.000Z'),
      });
      await planDjenRead(now, []);
      expect(await Lead.countDocuments({})).toBe(0);
      expect(await ProspectProcess.countDocuments({})).toBe(0);
      expect(await DjenPublication.countDocuments({})).toBe(0);
    });
  });
});
