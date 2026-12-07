import crypto from 'node:crypto';
import { Activity, Case, connect, disconnect, hashToken, PendingUpload, Session, Tenant, User } from '@fielddesk/db';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';
import { createMemoryFileStorage } from '../../providers/memory-file-storage.js';

const DEVICE = 'test-agent';
const { storage, objects, upload } = createMemoryFileStorage();
const app = buildApp({ storage });
const PDF = Buffer.from('%PDF-1.7 test');

let counter = 0;
const seedSession = async () => {
  counter += 1;
  const tenant = await Tenant.create({
    name: `Escritório ${counter}`,
    document: `8888888800${String(counter).padStart(4, '0')}`,
    status: 'active',
  });
  const user = await User.create({
    practice: 'court_expert',
    name: `Perito ${counter}`,
    email: `attachment-${counter}@x.com`,
    Tenant: tenant._id,
    role: ['admin'],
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

// Link, upload straight to the bucket and confirmation, as the browser does (AD-334).
const attach = async (as: <T extends request.Test>(req: T) => T, id: string, name: string, body = PDF) => {
  const link = await as(request(app).post(`/expert-cases/${id}/attachments/upload`)).send({
    mime: 'application/pdf',
    bytes: body.length,
  });
  upload(link.body.data.url, body, 'application/pdf');
  return as(request(app).post(`/expert-cases/${id}/attachments/${link.body.data.uploadId}/confirm`)).send({ name });
};

const CASE = {
  processNumber: '0001234-56.2026.5.02.0001',
  courtType: 'labor',
  serviceType: 'expert_examination',
  court: 'TRT2',
  subject: 'Insalubridade',
  nominationDate: '2026-11-01',
};

describe('link da pasta e anexos do serviço (SPA)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    objects.clear();
    await Promise.all([
      Case.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
      PendingUpload.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('o link da pasta aceita http(s), recusa o resto e pode ser apagado (SPA-01)', async () => {
    const { as } = await seedSession();
    const url = 'https://drive.google.com/drive/folders/abc';
    const created = await as(request(app).post('/expert-cases')).send({ ...CASE, folderUrl: url });
    expect(created.body.data.folderUrl).toBe(url);
    const patch = (body: object) => as(request(app).patch(`/expert-cases/${created.body.data.id}`)).send(body);
    expect((await patch({ folderUrl: 'javascript:alert(1)' })).status).toBe(400);
    const cleared = await patch({ folderUrl: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.folderUrl).toBeUndefined();
  });

  it('anexa, baixa e remove, com a cota acompanhando (SPA-03 a 05)', async () => {
    const { as, tenant } = await seedSession();
    const { id } = (await as(request(app).post('/expert-cases')).send(CASE)).body.data;
    const refused = await as(request(app).post(`/expert-cases/${id}/attachments/upload`)).send({
      mime: 'text/html',
      bytes: PDF.length,
    });
    expect(refused.status).toBe(415);
    const tooBig = await as(request(app).post(`/expert-cases/${id}/attachments/upload`)).send({
      mime: 'application/pdf',
      bytes: 21 * 1024 * 1024,
    });
    expect(tooBig.status).toBe(413);

    const added = await attach(as, id, 'Ação.pdf');
    expect(added.status).toBe(201);
    const [attachment] = added.body.data.attachments;
    expect(attachment).toMatchObject({ name: 'Ação.pdf', mime: 'application/pdf', bytes: PDF.length });
    expect(attachment).not.toHaveProperty('key');
    expect((await Tenant.findById(tenant._id).lean())?.storageBytes).toBe(PDF.length);

    const path = `/expert-cases/${id}/attachments/${attachment.id}`;
    const file = await as(request(app).get(path));
    expect(file.status).toBe(200);
    expect(file.body.data).toEqual({ url: expect.stringContaining('?name=A%C3%A7%C3%A3o.pdf'), name: 'Ação.pdf' });

    const removed = await as(request(app).delete(path));
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ id, name: 'Ação.pdf' });
    // The audit log names the deleted file (AD-348).
    await expect
      .poll(async () => Activity.findOne({ Tenant: tenant._id, action: 'delete' }).lean())
      .toMatchObject({ resource: 'attachments', recordId: id, label: 'Ação.pdf' });
    expect((await as(request(app).get(path))).status).toBe(404);
    expect(objects.size).toBe(0);
    expect((await Tenant.findById(tenant._id).lean())?.storageBytes).toBe(0);
  });

  it('excluir o serviço leva os anexos e devolve a cota; outro escritório não alcança (SPA-05, SPA-06)', async () => {
    const { as, tenant } = await seedSession();
    const other = await seedSession();
    const { id } = (await as(request(app).post('/expert-cases')).send(CASE)).body.data;
    const added = await attach(as, id, 'a.pdf');
    const path = `/expert-cases/${id}/attachments/${added.body.data.attachments[0].id}`;

    expect((await other.as(request(app).get(path))).status).toBe(404);

    expect((await as(request(app).delete(`/expert-cases/${id}`))).status).toBe(200);
    expect(objects.size).toBe(0);
    expect((await Tenant.findById(tenant._id).lean())?.storageBytes).toBe(0);
  });

  it('confirmar de novo não duplica; arquivo que não confere é recusado e devolve a cota (ARQ-03, ARQ-05)', async () => {
    const { as, tenant } = await seedSession();
    const { id } = (await as(request(app).post('/expert-cases')).send(CASE)).body.data;
    const link = await as(request(app).post(`/expert-cases/${id}/attachments/upload`)).send({
      mime: 'application/pdf',
      bytes: PDF.length,
    });
    const confirm = () =>
      as(request(app).post(`/expert-cases/${id}/attachments/${link.body.data.uploadId}/confirm`)).send({
        name: 'a.pdf',
      });
    expect((await confirm()).status).toBe(409);
    upload(link.body.data.url, PDF, 'application/pdf');
    expect((await confirm()).body.data.attachments).toHaveLength(1);
    expect((await confirm()).body.data.attachments).toHaveLength(1);
    expect((await Tenant.findById(tenant._id).lean())?.storageBytes).toBe(PDF.length);

    const fake = Buffer.from('<script>alert(1)</script>');
    const mismatch = await attach(as, id, 'b.pdf', fake);
    expect(mismatch.status).toBe(422);
    expect(mismatch.body.message).toBe('upload_mismatch');
    expect((await Tenant.findById(tenant._id).lean())?.storageBytes).toBe(PDF.length);
    expect(objects.size).toBe(1);
  });
});
