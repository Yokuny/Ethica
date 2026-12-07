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
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';

const DEVICE = 'test-agent';
const app = buildApp({ storage: null });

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
    name: 'Perito',
    email: `dash-${counter}@x.com`,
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
  const as = <T extends request.Test>(req: T): T => req.set('Cookie', `refreshToken=${raw}`).set('User-Agent', DEVICE);
  return { tenant, as };
};

const base = (Tenant: unknown, subject: string, extra: object) => ({
  Tenant,
  subject,
  serviceType: 'expert_examination',
  phase: 'awaiting_scheduling',
  status: 'active',
  ...extra,
});

describe('Dashboard (DSH)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      Case.deleteMany({}),
      Transaction.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('conta por tipo, encerrados e serviços dos últimos 25 meses pela nomeação ou pelo cadastro (DSH-02 a 04)', async () => {
    const { tenant, as } = await seedSession();
    const other = await seedSession();
    const month = dateInDisplayTz(new Date()).slice(0, 7);
    const nominated = `${shiftMonth(month, -2)}-10`;
    await Case.collection.insertMany([
      { ...base(tenant._id, 'a', { nominationDate: nominated }), createdAt: new Date() },
      {
        ...base(tenant._id, 'b', { nominationDate: `${shiftMonth(month, -30)}-01`, phase: 'settlement' }),
        createdAt: new Date(),
      },
      { ...base(tenant._id, 'c', { status: 'canceled', nominationDate: nominated }), createdAt: new Date() },
      { ...base(tenant._id, 'g', {}), createdAt: new Date() },
      { ...base(tenant._id, 'd', { serviceType: 'technical_assistance', phase: 'hired' }), createdAt: new Date() },
      { ...base(tenant._id, 'e', { serviceType: 'partnership', phase: 'in_progress' }), createdAt: new Date() },
      { ...base(other.tenant._id, 'f', {}), createdAt: new Date() },
    ]);

    const { body } = await as(request(app).get('/expert-cases/dashboard'));
    expect(body.data).toMatchObject({ total: 6, closed: 2 });
    expect(body.data.byType).toEqual([
      { serviceType: 'expert_examination', count: 4 },
      { serviceType: 'partnership', count: 1 },
      { serviceType: 'technical_assistance', count: 1 },
    ]);
    // 'b' is older than 25 months, 'c' is canceled, 'f' is from another office.
    expect(body.data.byMonth).toHaveLength(25);
    expect(body.data.byMonth.at(-1)).toEqual({
      month,
      count: 3,
      // Same count: by the type key.
      byType: [
        { serviceType: 'expert_examination', count: 1 },
        { serviceType: 'partnership', count: 1 },
        { serviceType: 'technical_assistance', count: 1 },
      ],
    });
    expect(body.data.byMonth.at(-3)).toEqual({
      month: shiftMonth(month, -2),
      count: 1,
      byType: [{ serviceType: 'expert_examination', count: 1 }],
    });
    expect(body.data.byMonth.at(-2)).toEqual({ month: shiftMonth(month, -1), count: 0, byType: [] });
    expect(body.data.byMonth.reduce((total: number, row: { count: number }) => total + row.count, 0)).toBe(4);
  });

  it('honorários: recebido somado das parcelas, saldo a receber, sem cancelados; só com o Financeiro (DSH-05, 06)', async () => {
    const { tenant, as } = await seedSession();
    const income = {
      Tenant: tenant._id,
      kind: 'income',
      category: 'fixed_fees',
      description: 'Honorários',
      dueDate: '2025-01-10',
    };
    await Transaction.collection.insertMany([
      {
        ...income,
        amountCents: 100_000,
        status: 'partial',
        installments: [
          { amountCents: 30_000, date: '2024-12-20' },
          { amountCents: 20_000, date: '2025-01-05' },
        ],
      },
      {
        ...income,
        amountCents: 90_000,
        status: 'canceled',
        installments: [{ amountCents: 90_000, date: '2025-01-05' }],
      },
    ]);

    const { body } = await as(request(app).get('/finance/dashboard'));
    expect(body.data).toEqual({
      receivableCents: 50_000,
      receivedCents: 50_000,
    });

    const operator = await seedSession(['operator']);
    expect((await operator.as(request(app).get('/finance/dashboard'))).status).toBe(403);
    expect((await operator.as(request(app).get('/expert-cases/dashboard'))).status).toBe(200);
  });
});
