import crypto from 'node:crypto';
import type { Role } from '@fielddesk/contracts';
import type { TenantDocument } from '@fielddesk/db';
import { Activity, Case, connect, disconnect, hashToken, Session, Tenant, User } from '@fielddesk/db';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';

const DEVICE = 'test-agent';
const app = buildApp({ storage: null });

let counter = 0;
const seedTenant = async () => {
  counter += 1;
  return Tenant.create({
    name: `Escritório ${counter}`,
    document: `7777777700${String(counter).padStart(4, '0')}`,
    status: 'active',
  });
};

const seedSession = async (tenantId: TenantDocument['_id'], role: Role[]) => {
  counter += 1;
  const user = await User.create({
    practice: 'court_expert',
    name: `Pessoa ${counter}`,
    email: `activity-log-${counter}@x.com`,
    Tenant: tenantId,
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
  return { user, as };
};

describe('diário de bordo (GES-01, AD-134)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      Activity.deleteMany({}),
      Case.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('grava a escrita do operador e só o admin consulta, com filtros', async () => {
    const tenant = await seedTenant();
    const admin = await seedSession(tenant._id, ['admin']);
    const operator = await seedSession(tenant._id, ['operator']);

    const created = await operator.as(request(app).post('/expert-cases')).send({
      processNumber: '0001234-56.2026.5.02.0001',
      courtType: 'labor',
      serviceType: 'expert_examination',
      court: 'TRT2',
      subject: 'Insalubridade',
    });
    expect(created.status).toBe(201);
    // Reads do not go into the log.
    await operator.as(request(app).get('/expert-cases'));

    await expect.poll(async () => (await admin.as(request(app).get('/tenant/activity-log'))).body.data?.total).toBe(1);
    const res = await admin.as(request(app).get(`/tenant/activity-log?module=expert_cases&userId=${operator.user.id}`));
    expect(res.body.data.items[0]).toMatchObject({
      userName: operator.user.name,
      module: 'expert_cases',
      action: 'create',
      recordId: created.body.data.id,
      label: '0001234-56.2026.5.02.0001',
    });

    const empty = await admin.as(request(app).get('/tenant/activity-log?action=delete'));
    expect(empty.body.data.total).toBe(0);

    const negado = await operator.as(request(app).get('/tenant/activity-log'));
    expect(negado.status).toBe(403);
  });

  it('a exclusão grava o nome do que foi apagado', async () => {
    const tenant = await seedTenant();
    const admin = await seedSession(tenant._id, ['admin']);
    const created = await admin.as(request(app).post('/expert-cases')).send({
      processNumber: '0004321-56.2026.5.02.0001',
      courtType: 'labor',
      serviceType: 'expert_examination',
      court: 'TRT2',
      subject: 'Periculosidade',
    });
    const removed = await admin.as(request(app).delete(`/expert-cases/${created.body.data.id}`));
    expect(removed.status).toBe(200);

    await expect
      .poll(async () => (await admin.as(request(app).get('/tenant/activity-log?action=delete'))).body.data?.total)
      .toBe(1);
    const res = await admin.as(request(app).get('/tenant/activity-log?action=delete'));
    expect(res.body.data.items[0]).toMatchObject({
      module: 'expert_cases',
      recordId: created.body.data.id,
      label: '0004321-56.2026.5.02.0001',
    });
  });

  it('cada exclusão grava o nome do que apagou; exclusão recusada não entra (AD-348)', async () => {
    const tenant = await seedTenant();
    const admin = await seedSession(tenant._id, ['admin']);
    const post = async (path: string, body: object) => {
      const res = await admin.as(request(app).post(path)).send(body);
      expect(res.status, path).toBe(201);
      return res.body.data.id as string;
    };
    const caseId = await post('/expert-cases', {
      processNumber: '0007777-56.2026.5.02.0001',
      courtType: 'labor',
      serviceType: 'expert_examination',
      court: 'TRT2',
      subject: 'Ruído',
      fixedFeesCents: 100_000,
    });
    const template = (await admin.as(request(app).get('/expert-reports/templates/standard-report'))).body.data;
    const section = template.sections[0].id as string;
    const deleted = {
      [`/agenda/${await post('/agenda', { type: 'meeting', title: 'Reunião com a parte', date: '2026-12-10', time: '14:00', durationMinutes: 30 })}`]:
        'Reunião com a parte',
      [`/finance/entries/${await post('/finance/entries', { kind: 'expense', category: 'travel', description: 'Pedágio; "ida"', amountCents: 1_000, dueDate: '2026-12-05' })}`]:
        'Pedágio; "ida"',
      [`/notifications/${await post('/notifications', { caseId, title: 'Esclarecimentos', dueDate: '2026-12-20' })}`]:
        'Esclarecimentos',
      [`/expert-reports/templates/${await post('/expert-reports/templates', { name: 'Modelo do escritório', type: 'report' })}`]:
        'Modelo do escritório',
      [`/expert-reports/signatories/${await post('/expert-reports/signatories', { name: 'Eng. Carla Souza', cpf: '', professionalRegistration: '', education: '', phone: '', header: '', footer: '' })}`]:
        'Eng. Carla Souza',
      [`/expert-reports/${await post('/expert-reports', { caseId, templateId: 'standard-report', sections: [{ id: section, variant: 'no' }] })}`]:
        'Laudo pericial',
    };
    // Refused deletions: a missing record and the case fee (AD-106).
    expect((await admin.as(request(app).delete('/agenda/6650f1a2b3c4d5e6f7a8b9c0'))).status).toBe(404);
    await expect.poll(async () => (await admin.as(request(app).get('/finance/entries'))).body.data?.total).toBe(2);
    const fee = (await admin.as(request(app).get('/finance/entries?kind=income'))).body.data.items[0];
    expect((await admin.as(request(app).delete(`/finance/entries/${fee.id}`))).status).toBe(409);

    for (const path of Object.keys(deleted)) {
      expect((await admin.as(request(app).delete(path))).status, path).toBe(200);
    }
    expect((await admin.as(request(app).delete(`/expert-cases/${caseId}`))).status).toBe(200);

    const labels = async () =>
      (await admin.as(request(app).get('/tenant/activity-log?action=delete&limit=50'))).body.data?.items.map(
        (item: { label?: string }) => item.label,
      );
    await expect.poll(async () => (await labels())?.length).toBe(Object.keys(deleted).length + 1);
    expect((await labels()).sort()).toEqual([...Object.values(deleted), '0007777-56.2026.5.02.0001'].sort());
  });

  it('não grava ação recusada nem mistura escritórios', async () => {
    const tenant = await seedTenant();
    const other = await seedTenant();
    const operator = await seedSession(tenant._id, ['operator']);
    const adminOther = await seedSession(other._id, ['admin']);

    const declined = await operator.as(request(app).delete('/expert-cases/6650f1a2b3c4d5e6f7a8b9c0'));
    expect(declined.status).toBe(403);
    await operator.as(request(app).patch('/me/profile')).send({ name: 'Nome Novo' });

    await expect.poll(async () => Activity.countDocuments({ Tenant: tenant._id })).toBe(1);
    const res = await adminOther.as(request(app).get('/tenant/activity-log'));
    expect(res.body.data.total).toBe(0);
  });
});
