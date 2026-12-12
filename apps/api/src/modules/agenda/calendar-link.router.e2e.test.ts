import crypto from 'node:crypto';
import { type Permissions, PROFILE_PERMISSIONS, type Role } from '@fielddesk/contracts';
import type { TenantDocument } from '@fielddesk/db';
import {
  Appointment,
  CalendarLink,
  connect,
  decrypt,
  disconnect,
  hashToken,
  Session,
  Tenant,
  User,
  WorkerJob,
} from '@fielddesk/db';
import type { GoogleCalendarClient } from '@fielddesk/google-calendar';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';

const DEVICE = 'test-agent';
const encKey = crypto.randomBytes(32).toString('base64');

// Fake Google client: the URL echoes the state; the code says which account answers (`code-<sub>`).
const google = {
  authorizationUrl: vi.fn(
    ({ state }: { state: string }) => `https://google.test/auth?state=${encodeURIComponent(state)}`,
  ),
  exchangeCode: vi.fn(async ({ code }: { code: string }) => {
    if (code === 'recusado') throw new Error('Google exchange: 400 invalid_grant');
    const sub = code.replace('code-', '');
    return { refreshToken: `refresh-${sub}`, sub, email: `${sub}@gmail.com` };
  }),
} as unknown as GoogleCalendarClient;

const app = buildApp({ storage: null, googleCalendar: google, secretEncKey: encKey });
const appWithoutGoogle = buildApp({ storage: null, googleCalendar: null });

let counter = 0;
const seedTenant = async () => {
  counter += 1;
  return Tenant.create({
    name: `Escritório ${counter}`,
    document: `6666666600${String(counter).padStart(4, '0')}`,
    status: 'active',
  });
};

const seedSession = async (tenantId: TenantDocument['_id'], role: Role[], permissions?: Permissions) => {
  counter += 1;
  const user = await User.create({
    practice: 'court_expert',
    name: `Pessoa ${counter}`,
    email: `calendar-link-${counter}@x.com`,
    Tenant: tenantId,
    role,
    permissions,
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

type SignedIn = Awaited<ReturnType<typeof seedSession>>;

const stateFor = async ({ as }: SignedIn): Promise<string> => {
  const res = await as(request(app).post('/agenda/calendar-link/authorization')).expect(200);
  return new URL(res.body.data.url).searchParams.get('state') as string;
};

const linkAs = async (session: SignedIn, code: string) =>
  session.as(request(app).post('/agenda/calendar-link')).send({ code, state: await stateFor(session) });

describe('vínculo com o Google Agenda (GAG-01, GAG-04, GAG-05)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      Appointment.deleteMany({}),
      CalendarLink.deleteMany({}),
      WorkerJob.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('sem o client do Google: GET devolve available false, desvincular funciona e as outras rotas calendar_link_not_configured', async () => {
    const tenant = await seedTenant();
    const { as } = await seedSession(tenant._id, ['admin']);

    const state = await as(request(appWithoutGoogle).get('/agenda/calendar-link')).expect(200);
    expect(state.body.data).toEqual({ available: false });

    const auth = await as(request(appWithoutGoogle).post('/agenda/calendar-link/authorization')).expect(503);
    expect(auth.body.message).toBe('calendar_link_not_configured');
    await as(request(appWithoutGoogle).post('/agenda/calendar-link')).send({ code: 'code-a', state: 'x' }).expect(503);
    // Unlinking never waits for the Google client: the worker cleans up when it has it.
    await as(request(appWithoutGoogle).delete('/agenda/calendar-link')).expect(204);
    await as(
      request(appWithoutGoogle).get(`/agenda/calendar-link/event-url?kind=appointment&id=${'a'.repeat(24)}`),
    ).expect(503);
  });

  it('sem agenda view: 403 em todas as rotas, nada gravado', async () => {
    const tenant = await seedTenant();
    const { as } = await seedSession(tenant._id, ['operator'], { ...PROFILE_PERMISSIONS.operator, agenda: [] });

    await as(request(app).get('/agenda/calendar-link')).expect(403);
    await as(request(app).post('/agenda/calendar-link/authorization')).expect(403);
    await as(request(app).post('/agenda/calendar-link')).send({ code: 'code-a', state: 'x' }).expect(403);
    await as(request(app).delete('/agenda/calendar-link')).expect(403);
    expect(await CalendarLink.countDocuments()).toBe(0);
  });

  it('vincula: grava a credencial cifrada, enfileira a primeira carga e a resposta não traz credencial', async () => {
    const tenant = await seedTenant();
    const session = await seedSession(tenant._id, ['admin']);

    const res = await linkAs(session, 'code-sub1');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      available: true,
      link: { googleEmail: 'sub1@gmail.com', status: 'active', pending: true },
    });

    const link = await CalendarLink.findOne({ User: session.user._id }).lean();
    expect(link?.status).toBe('active');
    expect(link?.refreshToken.ciphertext).not.toContain('refresh-sub1');
    expect(decrypt(link?.refreshToken as never, encKey)).toBe('refresh-sub1');
    const job = await WorkerJob.findOne({ kind: 'calendar_link_sync' }).lean();
    expect(job?.payload).toEqual({ linkId: link?._id.toString() });
    expect(job?.priority).toBe(1);

    await CalendarLink.updateOne(
      { _id: link?._id },
      { $set: { calendarId: 'cal-1', sent: { x: { hash: 'h', htmlLink: 'https://g/x' } } } },
    );
    const state = await session.as(request(app).get('/agenda/calendar-link')).expect(200);
    const body = JSON.stringify(state.body);
    for (const secret of ['refreshToken', 'calendarId', 'cal-1', 'sent', 'ciphertext']) {
      expect(body).not.toContain(secret);
    }
  });

  it('state de outra sessão, inválido ou código recusado não gravam nada', async () => {
    const tenant = await seedTenant();
    const owner = await seedSession(tenant._id, ['admin']);
    const other = await seedSession(tenant._id, ['admin']);

    const foreign = await other
      .as(request(app).post('/agenda/calendar-link'))
      .send({ code: 'code-sub1', state: await stateFor(owner) })
      .expect(400);
    expect(foreign.body.message).toBe('calendar_link_state_invalid');
    await owner.as(request(app).post('/agenda/calendar-link')).send({ code: 'code-sub1', state: 'lixo' }).expect(400);
    const refused = await linkAs(owner, 'recusado');
    expect(refused.status).toBe(502);
    expect(refused.body.message).toBe('calendar_link_failed');
    expect(await CalendarLink.countDocuments()).toBe(0);
  });

  it('mesma conta de novo mantém o vínculo; outra conta manda o antigo para a limpeza', async () => {
    const tenant = await seedTenant();
    const session = await seedSession(tenant._id, ['admin']);

    await linkAs(session, 'code-sub1');
    const first = await CalendarLink.findOne({ User: session.user._id }).lean();
    await CalendarLink.updateOne({ _id: first?._id }, { $set: { status: 'disconnected', calendarId: 'cal-1' } });

    await linkAs(session, 'code-sub1');
    const renewed = await CalendarLink.find({ User: session.user._id }).lean();
    expect(renewed).toHaveLength(1);
    expect(renewed[0]?.status).toBe('active');
    expect(renewed[0]?.calendarId).toBe('cal-1');

    await linkAs(session, 'code-sub2');
    const links = await CalendarLink.find({ User: session.user._id }).sort({ createdAt: 1 }).lean();
    expect(links.map((link) => [link.googleSub, link.status])).toEqual([
      ['sub1', 'unlinking'],
      ['sub2', 'active'],
    ]);
  });

  it('desvincular: 204, vira unlinking, enfileira a limpeza e o GET mostra sem vínculo', async () => {
    const tenant = await seedTenant();
    const session = await seedSession(tenant._id, ['admin']);
    await linkAs(session, 'code-sub1');
    await WorkerJob.deleteMany({});

    await session.as(request(app).delete('/agenda/calendar-link')).expect(204);

    const link = await CalendarLink.findOne({ User: session.user._id }).lean();
    expect(link?.status).toBe('unlinking');
    expect(await WorkerJob.countDocuments({ kind: 'calendar_link_sync', 'payload.linkId': link?._id.toString() })).toBe(
      1,
    );
    const state = await session.as(request(app).get('/agenda/calendar-link')).expect(200);
    expect(state.body.data).toEqual({ available: true });
  });

  it('event-url devolve o link do item já enviado e nada para o resto', async () => {
    const tenant = await seedTenant();
    const session = await seedSession(tenant._id, ['admin']);
    await linkAs(session, 'code-sub1');
    const id = 'a'.repeat(24);
    await CalendarLink.updateOne(
      { User: session.user._id },
      { $set: { [`sent.appointment${id}`]: { hash: 'h', htmlLink: 'https://calendar.google.test/e1' } } },
    );

    const found = await session
      .as(request(app).get(`/agenda/calendar-link/event-url?kind=appointment&id=${id}`))
      .expect(200);
    expect(found.body.data).toEqual({ url: 'https://calendar.google.test/e1' });
    const missing = await session
      .as(request(app).get(`/agenda/calendar-link/event-url?kind=deadline&id=${id}`))
      .expect(200);
    expect(missing.body.data).toEqual({});
    await session.as(request(app).get('/agenda/calendar-link/event-url?kind=outro&id=1')).expect(400);
  });

  it('criar compromisso marca os vínculos active do escritório como pendentes', async () => {
    const tenant = await seedTenant();
    const session = await seedSession(tenant._id, ['admin']);
    await linkAs(session, 'code-sub1');
    await CalendarLink.updateOne({ User: session.user._id }, { $unset: { pendingSince: 1 } });

    await session
      .as(request(app).post('/agenda'))
      .send({ type: 'meeting', title: 'Reunião', date: '2026-12-20', time: '10:00', durationMinutes: 60 })
      .expect(201);

    await expect
      .poll(async () => (await CalendarLink.findOne({ User: session.user._id }).lean())?.pendingSince)
      .toBeInstanceOf(Date);
  });
});
