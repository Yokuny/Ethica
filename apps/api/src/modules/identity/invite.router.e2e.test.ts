import { connect, disconnect, hashToken, Invite, Session, Tenant, User } from '@fielddesk/db';
import express from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { errorHandler } from '../../middlewares/error-handler.middleware.js';
import { createInviteRouter } from './invite.router.js';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/invites', createInviteRouter());
  app.use(errorHandler);
  return app;
};

const future = (days = 7) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const past = (days = 1) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

describe('invite routes (public)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });

  afterEach(async () => {
    await Promise.all([Session.deleteMany({}), Invite.deleteMany({}), User.deleteMany({}), Tenant.deleteMany({})]);
  });

  afterAll(async () => {
    await disconnect();
  });

  const seedTenant = async (name = 'Empresa Convite') =>
    Tenant.create({ name, document: `${Math.floor(Math.random() * 1e14)}`.padStart(14, '1'), status: 'provisioned' });

  const seedInvite = async (params: {
    tenant: string;
    token: string;
    status?: 'pending' | 'accepted' | 'revoked';
    expiresAt?: Date;
    email?: string;
  }) => {
    const invitedBy = await User.create({
      practice: 'court_expert',
      name: 'Root',
      email: `root-${params.token}@platform.com`,
      isPlatformAdmin: true,
      role: [],
    });
    return Invite.create({
      Tenant: params.tenant,
      email: params.email ?? 'convidado@empresa.com',
      role: 'admin',
      tokenHash: hashToken(params.token),
      status: params.status ?? 'pending',
      expiresAt: params.expiresAt ?? future(),
      invitedBy: invitedBy._id,
    });
  };

  describe('GET /invites/:token', () => {
    it('returns tenantName and email for a pending, non-expired token, without requiring authentication (FND-03/AC1)', async () => {
      const tenant = await seedTenant('Empresa Peek');
      await seedInvite({ tenant: tenant.id, token: 'token-valid', email: 'peek@empresa.com' });

      const res = await request(buildTestApp()).get('/invites/token-valid');

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ tenantName: 'Empresa Peek', email: 'peek@empresa.com' });
    });

    it('responds 410 with a distinct message for an expired token, never echoing the e-mail (FND-03/AC3)', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'token-expirado', expiresAt: past(), email: 'segredo@empresa.com' });

      const res = await request(buildTestApp()).get('/invites/token-expirado');

      expect(res.status).toBe(410);
      expect(res.body.message).toBe('expired_link');
      expect(JSON.stringify(res.body)).not.toContain('segredo@empresa.com');
    });

    it('responds 410 with a distinct message for an already-accepted token, never echoing the e-mail (FND-03/AC3)', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'token-aceito', status: 'accepted', email: 'segredo2@empresa.com' });

      const res = await request(buildTestApp()).get('/invites/token-aceito');

      expect(res.status).toBe(410);
      expect(res.body.message).toBe('used_link');
      expect(JSON.stringify(res.body)).not.toContain('segredo2@empresa.com');
    });

    it('responds 410 with a distinct message for a nonexistent token (FND-03/AC3)', async () => {
      const res = await request(buildTestApp()).get('/invites/token-que-nunca-existiu');

      expect(res.status).toBe(410);
      expect(res.body.message).toBe('invalid_link');
    });

    it('uses 3 pairwise-distinct 410 messages across expired/accepted/nonexistent', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'exp-a', expiresAt: past() });
      await seedInvite({ tenant: tenant.id, token: 'acc-a', status: 'accepted', email: 'outro@empresa.com' });

      const app = buildTestApp();
      const expired = await request(app).get('/invites/exp-a');
      const accepted = await request(app).get('/invites/acc-a');
      const missing = await request(app).get('/invites/not-exists');

      const messages = [expired.body.message, accepted.body.message, missing.body.message];
      expect(new Set(messages).size).toBe(3);
    });
  });

  describe('POST /invites/:token/accept', () => {
    it('creates the User with the invite role/tenant, marks the invite accepted, activates the tenant and hands over the passkey ticket (FND-03/AC2, APA-04)', async () => {
      const tenant = await seedTenant('Empresa Aceite');
      await seedInvite({ tenant: tenant.id, token: 'accept-1', email: 'novo@empresa.com' });

      const res = await request(buildTestApp())
        .post('/invites/accept-1/accept')
        .send({ name: 'Fulano Novo', practice: 'technical_assistant' });

      expect(res.status).toBe(201);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(res.body.data.passkeyToken).toEqual(expect.any(String));

      const user = await User.findOne({ email: 'novo@empresa.com' }).lean();
      expect(user).not.toBeNull();
      expect(user?.name).toBe('Fulano Novo');
      expect(user?.Tenant?.toString()).toBe(tenant.id);
      expect(user?.role).toEqual(['admin']);
      expect(user?.practice).toBe('technical_assistant');

      const invite = await Invite.findOne({ tokenHash: hashToken('accept-1') }).lean();
      expect(invite?.status).toBe('accepted');

      const reloadedTenant = await Tenant.findById(tenant.id).lean();
      expect(reloadedTenant?.status).toBe('active');

      // The session only opens with the passkey of the device (AD-220).
      expect(await Session.countDocuments({ user: user?._id })).toBe(0);
    });

    it('responds 400 and creates no user without practice or with an invalid one (AD-322)', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'no-practice', email: 'sematuacao@empresa.com' });

      for (const body of [{ name: 'Fulano' }, { name: 'Fulano', practice: 'judge' }]) {
        const res = await request(buildTestApp()).post('/invites/no-practice/accept').send(body);
        expect(res.status).toBe(400);
      }
      expect(await User.countDocuments({ email: 'sematuacao@empresa.com' })).toBe(0);
    });

    it('responds 400 and creates no user when a password is still sent (AD-155)', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'with-password', email: 'curta@empresa.com' });

      const res = await request(buildTestApp())
        .post('/invites/with-password/accept')
        .send({ name: 'Fulano', practice: 'none', password: 'passwordSegura123' });

      expect(res.status).toBe(400);
      expect(await User.countDocuments({ email: 'curta@empresa.com' })).toBe(0);
    });

    it('responds 410 and creates no second user when the same token is reused after acceptance', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'reuso-1', email: 'reuso@empresa.com' });
      const app = buildTestApp();

      const first = await request(app).post('/invites/reuso-1/accept').send({ name: 'Primeiro', practice: 'none' });
      expect(first.status).toBe(201);

      const second = await request(app).post('/invites/reuso-1/accept').send({ name: 'Segundo', practice: 'none' });
      expect(second.status).toBe(410);
      expect(await User.countDocuments({ email: 'reuso@empresa.com' })).toBe(1);
    });

    it('creates exactly one User when the same token is accepted concurrently — the loser gets 410 (FND-15)', async () => {
      const tenant = await seedTenant();
      await seedInvite({ tenant: tenant.id, token: 'corrida-1', email: 'corrida@empresa.com' });
      const app = buildTestApp();

      const [res1, res2] = await Promise.all([
        request(app).post('/invites/corrida-1/accept').send({ name: 'Corredor A', practice: 'none' }),
        request(app).post('/invites/corrida-1/accept').send({ name: 'Corredor B', practice: 'none' }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([201, 410]);
      expect(await User.countDocuments({ email: 'corrida@empresa.com' })).toBe(1);
      expect(await Session.countDocuments({})).toBe(0);
    });
  });
});
