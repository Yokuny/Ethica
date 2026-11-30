import crypto from 'node:crypto';
import type { Permissions, Role } from '@ethica/contracts';
import type { TenantDocument } from '@ethica/db';
import {
  CourtDivision,
  connect,
  DjenPublication,
  disconnect,
  hashToken,
  ProspectArea,
  ProspectProcess,
  Session,
  Tenant,
  User,
} from '@ethica/db';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';

const DEVICE = 'test-agent';
const app = buildApp();
const SAO_PAULO = 3550308;
const RIO = 3304557;

let counter = 0;
const seedSession = async (role: Role[], tenantId?: TenantDocument['_id'], permissions?: Permissions) => {
  counter += 1;
  const tenant =
    tenantId ??
    (
      await Tenant.create({
        name: `Escritório ${counter}`,
        document: `6666666600${String(counter).padStart(4, '0')}`,
        status: 'active',
      })
    )._id;
  const user = await User.create({
    practice: 'court_expert',
    name: `Perito ${counter}`,
    email: `prospeccao-${counter}@x.com`,
    Tenant: tenant,
    role,
    ...(permissions && { permissions }),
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

let djenId = 0;
const publication = (court: string, orgId: number, orgName: string, processNumber: string) => {
  djenId += 1;
  return DjenPublication.create({
    djenId,
    court,
    orgId,
    orgName,
    processNumber,
    day: '2026-11-27',
    kind: 'Intimação',
    text: 'Nomeio como perito…',
  });
};

describe('prospecção: áreas e cidade do órgão', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await CourtDivision.createIndexes();
  });
  afterEach(async () => {
    await Promise.all([
      ProspectArea.deleteMany({}),
      DjenPublication.deleteMany({}),
      ProspectProcess.deleteMany({}),
      CourtDivision.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('cria, lista com varas, tribunais e órgãos sem vara, edita e apaga a própria área', async () => {
    const operator = await seedSession(['operator']);
    await CourtDivision.create({
      courtType: 'labor',
      name: '1ª Vara do Trabalho de São Paulo',
      court: 'TRT2',
      state: 'SP',
      city: 'São Paulo',
      ibgeCode: SAO_PAULO,
    });
    await publication('TRT2', 10, 'VARA DO TRABALHO DE ALGUM LUGAR', '0000001-00.2026.5.02.0001');
    await publication('TRT2', 10, 'VARA DO TRABALHO DE ALGUM LUGAR', '0000002-00.2026.5.02.0001');
    await publication('TJRJ', 20, 'Vara Cível do Rio', '0000003-00.2026.8.19.0001');

    const unknown = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ ibgeCode: 1, radiusKm: 30, specialties: [] });
    expect(unknown.status).toBe(400);
    expect(unknown.body.message).toBe('municipality_not_found');

    const created = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ['medical'] });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      ibgeCode: SAO_PAULO,
      state: 'SP',
      city: 'São Paulo',
      radiusKm: 30,
      specialties: ['medical'],
      divisions: 1,
    });
    expect(created.body.data.courts).toEqual(expect.arrayContaining(['TRT2', 'TRT15', 'TJSP']));
    const id = created.body.data.id;

    const listed = await operator.as(request(app).get('/prospecting/areas')).expect(200);
    expect(listed.body.data.areas).toHaveLength(1);
    expect(listed.body.data.areas[0]).toMatchObject({ id, divisions: 1 });
    expect(listed.body.data.pendingOrgans).toEqual([
      { court: 'TRT2', orgId: 10, orgName: 'VARA DO TRABALHO DE ALGUM LUGAR', states: ['SP'] },
    ]);

    const municipalities = await operator.as(request(app).get('/prospecting/municipalities?state=SP')).expect(200);
    expect(municipalities.body.data).toHaveLength(645);
    expect(municipalities.body.data).toContainEqual({ ibgeCode: SAO_PAULO, name: 'São Paulo' });
    await operator.as(request(app).get('/prospecting/municipalities?state=XX')).expect(400);

    const updated = await operator
      .as(request(app).put(`/prospecting/areas/${id}`))
      .send({ ibgeCode: RIO, radiusKm: 20, specialties: [] });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ id, state: 'RJ', city: 'Rio de Janeiro', radiusKm: 20, divisions: 0 });
    expect(updated.body.data.courts).toEqual(expect.arrayContaining(['TRT1', 'TJRJ']));

    await operator.as(request(app).delete(`/prospecting/areas/${id}`)).expect(204);
    const empty = await operator.as(request(app).get('/prospecting/areas')).expect(200);
    expect(empty.body.data).toEqual({ areas: [], pendingOrgans: [] });
  });

  it('não vê nem mexe na área de outra pessoa; sem permissão é 403', async () => {
    const owner = await seedSession(['operator']);
    const colleague = await seedSession(['admin'], owner.tenant);
    const without = await seedSession(['operator'], owner.tenant, { expert_cases: ['view'] });
    const created = await owner
      .as(request(app).post('/prospecting/areas'))
      .send({ ibgeCode: SAO_PAULO, radiusKm: 30, specialties: [] })
      .expect(201);
    const id = created.body.data.id;

    expect((await colleague.as(request(app).get('/prospecting/areas'))).body.data.areas).toEqual([]);
    const edit = await colleague
      .as(request(app).put(`/prospecting/areas/${id}`))
      .send({ ibgeCode: RIO, radiusKm: 30, specialties: [] });
    expect(edit.status).toBe(404);
    expect(edit.body.message).toBe('not_found');
    await colleague.as(request(app).delete(`/prospecting/areas/${id}`)).expect(404);
    expect(await ProspectArea.countDocuments({ _id: id, city: 'São Paulo' })).toBe(1);

    await without.as(request(app).get('/prospecting/areas')).expect(403);
    await without.as(request(app).get('/prospecting/municipalities?state=SP')).expect(403);
    await without
      .as(request(app).post('/prospecting/areas'))
      .send({ ibgeCode: SAO_PAULO, radiusKm: 30, specialties: [] })
      .expect(403);
  });

  it('a cidade do órgão cria a vara e a liga à publicação e ao processo; o mesmo nome em outro tribunal é 409', async () => {
    const operator = await seedSession(['operator']);
    const orgName = 'VARA DO TRABALHO DE ALGUM LUGAR';
    const pub = await publication('TRT2', 10, orgName, '0000001-00.2026.5.02.0001');
    await ProspectProcess.create({
      processNumber: '0000001-00.2026.5.02.0001',
      court: 'TRT2',
      orgId: 10,
      orgName,
      lastDay: '2026-11-27',
    });

    const missing = await operator
      .as(request(app).post('/prospecting/organs'))
      .send({ court: 'TRT2', organId: 99, ibgeCode: SAO_PAULO });
    expect(missing.status).toBe(404);
    const otherState = await operator
      .as(request(app).post('/prospecting/organs'))
      .send({ court: 'TRT2', organId: 10, ibgeCode: RIO });
    expect(otherState.status).toBe(400);
    expect(otherState.body.message).toBe('invalid_data');

    await operator
      .as(request(app).post('/prospecting/organs'))
      .send({ court: 'TRT2', organId: 10, ibgeCode: SAO_PAULO })
      .expect(204);
    const division = await CourtDivision.findOne({ djenOrgIds: 10 }).lean();
    expect(division).toMatchObject({
      name: 'Vara do Trabalho de Algum Lugar',
      court: 'TRT2',
      courtType: 'labor',
      state: 'SP',
      city: 'São Paulo',
      ibgeCode: SAO_PAULO,
    });
    expect((await DjenPublication.findById(pub._id).lean())?.CourtDivision?.toString()).toBe(division?._id.toString());
    expect((await ProspectProcess.findOne({ orgId: 10 }).lean())?.CourtDivision?.toString()).toBe(
      division?._id.toString(),
    );

    // Another organ with the same name and city in another court: the registry keeps one per name and city.
    await publication('TJSP', 30, orgName, '0000004-00.2026.8.26.0001');
    const conflict = await operator
      .as(request(app).post('/prospecting/organs'))
      .send({ court: 'TJSP', organId: 30, ibgeCode: SAO_PAULO });
    expect(conflict.status).toBe(409);
    expect(conflict.body.message).toBe('already_exists');
  });
});
