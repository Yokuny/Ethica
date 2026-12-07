import crypto from 'node:crypto';
import type { Role } from '@fielddesk/contracts';
import {
  Case,
  connect,
  dateInDisplayTz,
  disconnect,
  hashToken,
  Session,
  shiftMonth,
  Tenant,
  Transaction,
  User,
} from '@fielddesk/db';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';

const DEVICE = 'test-agent';
const app = buildApp();
const today = dateInDisplayTz(new Date());

let counter = 0;
const seedSession = async (role: Role[] = ['admin']) => {
  counter += 1;
  const tenant = await Tenant.create({
    name: `Escritório ${counter}`,
    document: `6666666600${String(counter).padStart(4, '0')}`,
    status: 'active',
  });
  const user = await User.create({
    practice: 'court_expert',
    name: `Perito ${counter}`,
    email: `fin-${counter}@x.com`,
    Tenant: tenant._id,
    role,
  });
  const raw = jwt.sign({ user: user.id, jti: crypto.randomUUID() }, env.SESSION_JWT_SECRET);
  await Session.create({
    user: user.id,
    tokenHash: hashToken(raw),
    deviceInfo: DEVICE,
    expiresAt: new Date(Date.now() + 3600_000),
  });
  return <T extends request.Test>(req: T): T => req.set('Cookie', `refreshToken=${raw}`).set('User-Agent', DEVICE);
};

const FEE = {
  kind: 'income',
  category: 'fixed_fees',
  description: 'Honorários fixados',
  amountCents: 480_000,
  dueDate: '2026-12-01',
};

describe('recebimento parcial de honorários (PRZ-02, AD-111)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      Transaction.deleteMany({}),
      Case.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('R$ 4.800: parcela de 1.500 deixa parcial com saldo 3.300; estorno volta a previsto; quitação liquida', async () => {
    const as = await seedSession();
    const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;

    const partial = await as(request(app).post(`/finance/entries/${id}/installments`)).send({
      amountCents: 150_000,
      date: today,
      account: 'Banco do Brasil',
    });
    expect(partial.status).toBe(201);
    expect(partial.body.data).toMatchObject({ status: 'partial', receivedCents: 150_000, balanceCents: 330_000 });
    const [installment] = partial.body.data.installments;
    expect(installment).toMatchObject({ amountCents: 150_000, date: today, account: 'Banco do Brasil' });

    const estorno = await as(request(app).delete(`/finance/entries/${id}/installments/${installment.id}`));
    expect(estorno.body.data).toMatchObject({
      status: 'expected',
      receivedCents: 0,
      balanceCents: 480_000,
      installments: [],
    });

    await as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 300_000, date: today });
    const quitado = await as(request(app).post(`/finance/entries/${id}/installments`)).send({
      amountCents: 180_000,
      date: today,
    });
    expect(quitado.body.data).toMatchObject({ status: 'settled', balanceCents: 0 });
  });

  it('o lançamento abre pela página dele (SGD-02); de outro escritório ou inexistente é 404', async () => {
    const as = await seedSession();
    const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;
    expect((await as(request(app).get(`/finance/entries/${id}`))).body.data).toMatchObject({
      id,
      balanceCents: 480_000,
    });
    const other = await seedSession();
    expect((await other(request(app).get(`/finance/entries/${id}`))).status).toBe(404);
  });

  it('parcela maior que o saldo é recusada com 422 parcel_exceeds_balance e nada muda', async () => {
    const as = await seedSession();
    const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 400_000, date: today });

    const excede = await as(request(app).post(`/finance/entries/${id}/installments`)).send({
      amountCents: 80_001,
      date: today,
    });
    expect(excede.status).toBe(422);
    expect(excede.body.message).toBe('parcel_exceeds_balance');
    expect((await Transaction.findById(id).lean())?.installments).toHaveLength(1);
  });

  it('honorário não é excluído nem tem status à mão; valor não fica abaixo do recebido; despesa continua excluível', async () => {
    const as = await seedSession();
    const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 200_000, date: today });

    const removal = await as(request(app).delete(`/finance/entries/${id}`));
    expect(removal.status).toBe(409);
    expect(removal.body.message).toBe('fee_cannot_be_removed');

    const manual = await as(request(app).patch(`/finance/entries/${id}`)).send({ status: 'settled' });
    expect(manual.status).toBe(422);
    expect(manual.body.message).toBe('fee_status_comes_from_parcels');

    const abaixo = await as(request(app).patch(`/finance/entries/${id}`)).send({ amountCents: 199_999 });
    expect(abaixo.status).toBe(422);
    expect(abaixo.body.message).toBe('amount_below_received');

    // The form sends every field, category included (which drops `categoryName` in the update).
    const full = await as(request(app).patch(`/finance/entries/${id}`)).send({ ...FEE, amountCents: 480_000 });
    expect(full.status).toBe(200);
    expect(full.body.data).toMatchObject({ category: 'fixed_fees', status: 'partial' });

    const igual = await as(request(app).patch(`/finance/entries/${id}`)).send({ amountCents: 200_000 });
    expect(igual.body.data).toMatchObject({ status: 'settled', balanceCents: 0 });

    const expense = (
      await as(request(app).post('/finance/entries')).send({
        kind: 'expense',
        category: 'supplies',
        description: 'Calibração',
        amountCents: 10_000,
        dueDate: today,
      })
    ).body.data;
    expect((await as(request(app).delete(`/finance/entries/${expense.id}`))).status).toBe(200);
  });

  it('data do pagamento: o lançamento nasce pago nesse dia e a despesa em aberto é quitada com ela (AD-201)', async () => {
    const as = await seedSession();
    const post = async (body: object) => (await as(request(app).post('/finance/entries')).send(body)).body.data;
    const expense = {
      kind: 'expense',
      category: 'travel',
      description: 'Viagem',
      amountCents: 5_000,
      dueDate: '2026-11-20',
    };
    expect(await post({ ...expense, settledDate: '2026-10-15' })).toMatchObject({
      status: 'settled',
      settledDate: '2026-10-15',
    });

    const fee = await post({
      kind: 'income',
      category: 'advance_fees',
      description: 'Adiantamento',
      amountCents: 80_000,
      dueDate: '2026-11-20',
      settledDate: '2026-10-20',
    });
    expect(fee).toMatchObject({ status: 'settled', receivedCents: 80_000 });
    expect(fee.installments[0]).toMatchObject({ amountCents: 80_000, date: '2026-10-20' });

    const open = await post(expense);
    const patch = (body: object) => as(request(app).patch(`/finance/entries/${open.id}`)).send(body);
    expect((await patch({ settledDate: '2026-10-25' })).body.data).toMatchObject({
      status: 'settled',
      settledDate: '2026-10-25',
    });
    expect((await patch({ settledDate: '2026-10-26' })).body.data.settledDate).toBe('2026-10-26');
    const reopened = (await patch({ status: 'expected' })).body.data;
    expect(reopened.status).toBe('expected');
    expect(reopened.settledDate).toBeUndefined();
  });

  it('anular tira o lançamento de todos os totais; reativar devolve valor e recebimentos (AD-200)', async () => {
    const as = await seedSession();
    const post = async (body: object) => (await as(request(app).post('/finance/entries')).send(body)).body.data;
    const fee = await post({
      kind: 'income',
      category: 'fixed_fees',
      description: 'Honorários',
      amountCents: 100_000,
      dueDate: today,
    });
    await as(request(app).post(`/finance/entries/${fee.id}/installments`)).send({ amountCents: 30_000, date: today });
    const expense = await post({
      kind: 'expense',
      category: 'travel',
      description: 'Viagem',
      amountCents: 5_000,
      dueDate: today,
    });
    const patch = (id: string, body: object) => as(request(app).patch(`/finance/entries/${id}`)).send(body);
    await patch(expense.id, { status: 'settled' });
    const totals = async () => ({
      summary: (await as(request(app).get('/finance/summary'))).body.data,
      dashboard: (await as(request(app).get('/finance/dashboard'))).body.data,
    });
    expect((await totals()).summary).toMatchObject({ receivableCents: 70_000, receivedMonthCents: 30_000 });

    expect((await patch(fee.id, { status: 'canceled' })).body.data).toMatchObject({
      status: 'canceled',
      amountCents: 100_000,
    });
    await patch(expense.id, { status: 'canceled' });
    const annulled = await totals();
    expect(annulled.summary).toMatchObject({ receivableCents: 0, receivedMonthCents: 0, expensesMonthCents: 0 });
    expect(annulled.dashboard).toEqual({ receivableCents: 0, receivedCents: 0 });
    const receipt = await as(request(app).post(`/finance/entries/${fee.id}/installments`)).send({
      amountCents: 1_000,
      date: today,
    });
    expect(receipt.status).toBe(422);
    expect((await patch(fee.id, { amountCents: 120_000 })).body.data.status).toBe('canceled');

    expect((await patch(fee.id, { status: 'expected' })).body.data).toMatchObject({
      status: 'partial',
      amountCents: 120_000,
      receivedCents: 30_000,
    });
    expect((await patch(expense.id, { status: 'expected' })).body.data.status).toBe('settled');
  });

  it('ordena pelo clique na coluna: descrição sem acento, valor e vencimento (AD-192)', async () => {
    const as = await seedSession();
    const post = async (body: object) =>
      (await as(request(app).post('/finance/entries')).send({ ...FEE, ...body })).body.data.id as string;
    const a = await post({ description: 'Ávila', amountCents: 300, dueDate: '2026-12-03' });
    const b = await post({ description: 'banco', amountCents: 100, dueDate: '2026-12-01' });
    const c = await post({ description: 'Custas', amountCents: 200, dueDate: '2026-12-02' });
    const ids = async (query: string) =>
      ((await as(request(app).get(`/finance/entries?${query}`))).body.data.items as { id: string }[]).map(
        (item) => item.id,
      );
    // Without a click, the latest due date first.
    expect(await ids('')).toEqual([a, c, b]);
    expect(await ids('sort=description&order=asc')).toEqual([a, b, c]);
    expect(await ids('sort=amountCents&order=asc')).toEqual([b, c, a]);
    expect(await ids('sort=dueDate&order=asc')).toEqual([b, c, a]);
    expect((await as(request(app).get('/finance/entries?sort=kind'))).status).toBe(400);
  });

  it('filtra pela categoria: o planejamento de rota só acha o deslocamento previsto da OS nos dias (AD-301)', async () => {
    const as = await seedSession();
    const post = async (body: object) =>
      (await as(request(app).post('/finance/entries')).send({ ...FEE, kind: 'expense', amountCents: 100, ...body }))
        .body.data.id as string;
    const travel = await post({ category: 'travel', description: 'Deslocamento', dueDate: '2026-12-16' });
    await post({ category: 'food', description: 'Almoço', dueDate: '2026-12-16' });
    await post({ category: 'travel', description: 'Fora dos dias', dueDate: '2026-12-23' });
    const ids = async (query: string) =>
      ((await as(request(app).get(`/finance/entries?${query}`))).body.data.items as { id: string }[]).map(
        (item) => item.id,
      );
    expect(await ids('kind=expense&category=travel&state=expected&from=2026-12-16&to=2026-12-23')).toEqual([travel]);
    expect((await as(request(app).get('/finance/entries?category=travels'))).status).toBe(400);
  });

  it('resumo e fluxo contam o recebido pela data de cada parcela e o saldo como a receber (PRZ-02.5)', async () => {
    const as = await seedSession();
    const { id } = (await as(request(app).post('/finance/entries')).send({ ...FEE, dueDate: '2020-01-10' })).body.data;
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 150_000, date: today });
    // Installment from another month: goes into that month's received, not this one's (nor the 1-month flow).
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({
      amountCents: 50_000,
      date: '2020-02-01',
    });

    const summary = (await as(request(app).get('/finance/summary'))).body.data;
    expect(summary).toMatchObject({ receivableCents: 280_000, lateCents: 280_000, receivedMonthCents: 150_000 });

    const flow = (await as(request(app).get('/finance/flow?months=1'))).body.data;
    expect(flow).toEqual([{ month: today.slice(0, 7), receivedCents: 150_000, receivableCents: 0, expensesCents: 0 }]);

    const atrasados = (await as(request(app).get('/finance/entries?state=overdue'))).body.data;
    expect(atrasados.items.map((item: { id: string }) => item.id)).toEqual([id]);
  });

  it('categorias somam os meses completos do período pelas datas do fluxo de caixa (AD-253, AD-255)', async () => {
    const as = await seedSession();
    const lastMonth = `${shiftMonth(today.slice(0, 7), -1)}-15`;
    const { id } = (await as(request(app).post('/finance/entries')).send({ ...FEE, dueDate: '2020-01-10' })).body.data;
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 150_000, date: today });
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 40_000, date: lastMonth });
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({
      amountCents: 25_000,
      date: `${shiftMonth(today.slice(0, 7), -2)}-15`,
    });
    // Before both periods: out.
    await as(request(app).post(`/finance/entries/${id}/installments`)).send({
      amountCents: 50_000,
      date: '2020-02-01',
    });
    // Canceled income never counts.
    const canceled = (await as(request(app).post('/finance/entries')).send({ ...FEE, category: 'contracted_fees' }))
      .body.data;
    await as(request(app).post(`/finance/entries/${canceled.id}/installments`)).send({
      amountCents: 10_000,
      date: today,
    });
    await Transaction.updateOne({ _id: canceled.id }, { status: 'canceled' });
    // Settled expense goes by the settlement date (last month), not by the due date (this month).
    const expense = (
      await as(request(app).post('/finance/entries')).send({
        kind: 'expense',
        category: 'fees_and_taxes',
        description: 'Taxa',
        amountCents: 7_000,
        dueDate: today,
      })
    ).body.data;
    await Transaction.updateOne({ _id: expense.id }, { status: 'settled', settledDate: lastMonth });

    const categories = async (query: string) => (await as(request(app).get(`/finance/categories?${query}`))).body.data;
    // Complete months only: this month's installment is out; last month is the 1-month period.
    expect(await categories('kind=income&months=1')).toEqual([
      { category: 'fixed_fees', totalCents: 40_000, previousCents: 25_000 },
    ]);
    expect(await categories('kind=expense&months=1')).toEqual([
      { category: 'fees_and_taxes', totalCents: 7_000, previousCents: 0 },
    ]);
    // Canceled income never counts, in any period.
    expect(await categories('kind=income&months=12')).toEqual([
      { category: 'fixed_fees', totalCents: 65_000, previousCents: 0 },
    ]);
    expect((await as(request(app).get('/finance/categories?kind=income&months=13'))).status).toBe(400);
  });

  it('alterar o honorário fixado da perícia atualiza o lançamento existente em vez de criar outro', async () => {
    const as = await seedSession();
    const legalCase = (
      await as(request(app).post('/expert-cases')).send({
        processNumber: '0001234-56.2026.5.02.0001',
        courtType: 'labor',
        serviceType: 'expert_examination',
        court: 'TRT2',
        subject: 'Insalubridade',
      })
    ).body.data;

    await as(request(app).patch(`/expert-cases/${legalCase.id}`)).send({ fixedFeesCents: 300_000 });
    await expect.poll(() => Transaction.countDocuments({ Case: legalCase.id })).toBe(1);

    await as(request(app).patch(`/expert-cases/${legalCase.id}`)).send({ fixedFeesCents: 350_000 });
    await expect
      .poll(async () => (await Transaction.findOne({ Case: legalCase.id }).lean())?.amountCents)
      .toBe(350_000);
    expect(await Transaction.countDocuments({ Case: legalCase.id })).toBe(1);
  });

  describe('falhas', () => {
    const CASE = {
      processNumber: '0001234-56.2026.5.02.0001',
      courtType: 'labor',
      serviceType: 'expert_examination',
      court: 'TRT2',
      subject: 'Insalubridade',
    };

    it('duas parcelas ao mesmo tempo nunca passam do valor do honorário', async () => {
      const as = await seedSession();
      const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;
      const pay = () =>
        as(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 300_000, date: today });

      const results = await Promise.all([pay(), pay(), pay()]);
      expect(results.map((result) => result.status).sort()).toEqual([201, 422, 422]);
      const saved = await Transaction.findById(id).lean();
      expect(saved?.installments).toHaveLength(1);
      expect(saved?.status).toBe('partial');
    });

    it('o honorário fixado mudado duas vezes ao mesmo tempo continua um lançamento só', async () => {
      const as = await seedSession();
      const legalCase = (await as(request(app).post('/expert-cases')).send(CASE)).body.data;
      const fee = (fixedFeesCents: number) =>
        as(request(app).patch(`/expert-cases/${legalCase.id}`)).send({ fixedFeesCents });

      await Promise.all([fee(300_000), fee(350_000), fee(400_000)]);
      await expect.poll(() => Transaction.countDocuments({ Case: legalCase.id })).toBeGreaterThan(0);
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(await Transaction.countDocuments({ Case: legalCase.id })).toBe(1);
    });

    it('data impossível e valor fora do real param na borda (400), nunca chegam ao banco', async () => {
      const as = await seedSession();
      for (const body of [
        { ...FEE, dueDate: '2026-13-45' },
        { ...FEE, dueDate: '2026-02-30' },
        { ...FEE, amountCents: 0 },
        { ...FEE, amountCents: 10.5 },
        { ...FEE, amountCents: 1e17 },
        { ...FEE, kind: 'gift' },
        { ...FEE, Tenant: 'x' },
      ]) {
        expect((await as(request(app).post('/finance/entries')).send(body)).status).toBe(400);
      }
      const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;
      const parcel = (body: object) => as(request(app).post(`/finance/entries/${id}/installments`)).send(body);
      expect((await parcel({ amountCents: 100, date: '2026-02-31' })).status).toBe(400);
      expect((await parcel({ amountCents: -100, date: today })).status).toBe(400);
      expect(await Transaction.countDocuments({})).toBe(1);
    });

    it('lançamento de outro escritório é 404 em toda operação; estorno de parcela inexistente é 404', async () => {
      const owner = await seedSession();
      const other = await seedSession();
      const { id } = (await owner(request(app).post('/finance/entries')).send(FEE)).body.data;
      const parcel = (
        await owner(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 100, date: today })
      ).body.data.installments[0];

      expect((await other(request(app).patch(`/finance/entries/${id}`)).send({ description: 'X' })).status).toBe(404);
      expect(
        (await other(request(app).post(`/finance/entries/${id}/installments`)).send({ amountCents: 1, date: today }))
          .status,
      ).toBe(404);
      expect((await other(request(app).delete(`/finance/entries/${id}/installments/${parcel.id}`))).status).toBe(404);
      expect((await other(request(app).get('/finance/entries'))).body.data.total).toBe(0);
      expect(
        (await owner(request(app).delete(`/finance/entries/${id}/installments/64b000000000000000000001`))).status,
      ).toBe(404);
    });

    it('honorário anulado não recebe parcela; escritório sem lançamentos tem resumo zerado', async () => {
      const as = await seedSession();
      const empty = await as(request(app).get('/finance/summary'));
      expect(empty.status).toBe(200);
      const { id } = (await as(request(app).post('/finance/entries')).send(FEE)).body.data;
      await as(request(app).patch(`/finance/entries/${id}`)).send({ status: 'canceled' });
      const parcel = await as(request(app).post(`/finance/entries/${id}/installments`)).send({
        amountCents: 100,
        date: today,
      });
      expect(parcel.status).toBe(422);
    });

    it('banco fora do ar: 500 com a chave de erro, sem o detalhe técnico', async () => {
      const as = await seedSession();
      const spy = vi.spyOn(Transaction, 'find').mockImplementationOnce(() => {
        throw new Error('connection lost 10.0.0.1');
      });
      const response = await as(request(app).get('/finance/entries'));
      spy.mockRestore();
      expect(response.status).toBe(500);
      expect(response.body.message).toBe('internal_error');
      expect(JSON.stringify(response.body)).not.toContain('10.0.0.1');
    });
  });
});
