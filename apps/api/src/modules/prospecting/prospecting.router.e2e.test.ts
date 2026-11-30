import crypto from 'node:crypto';
import { type Permissions, type Practice, type ProspectStage, personNameKeys, type Role } from '@ethica/contracts';
import type { ProspectProcessDocument, TenantDocument } from '@ethica/db';
import {
  Case,
  CourtDivision,
  connect,
  DjenPublication,
  dateInDisplayTz,
  disconnect,
  hashToken,
  Lead,
  newObjectId,
  Party,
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
type Profile = { practice?: Practice; name?: string; professionalRegistration?: string };
const seedSession = async (
  role: Role[],
  tenantId?: TenantDocument['_id'],
  permissions?: Permissions,
  profile: Profile = {},
) => {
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
    practice: profile.practice ?? 'court_expert',
    name: profile.name ?? `Perito ${counter}`,
    ...(profile.professionalRegistration && { professionalRegistration: profile.professionalRegistration }),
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
  return { tenant, user, as };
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

const GUARULHOS = 3518800;
const today = dateInDisplayTz(new Date());
const day = (offset: number): string => {
  const date = new Date(`${today}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};

let processSeq = 0;
type ObjectId = TenantDocument['_id'];
const prospectProcess = (
  divisionId: ObjectId,
  stages: { closesOn: string; cancelled?: boolean; stage?: ProspectStage }[],
  extra: Partial<ProspectProcessDocument> = {},
) => {
  processSeq += 1;
  const processNumber = `00000${String(processSeq).padStart(2, '0')}-00.2026.8.26.0001`;
  return ProspectProcess.create({
    processNumber,
    court: 'TJSP',
    orgId: processSeq,
    orgName: 'Vara',
    CourtDivision: divisionId,
    specialties: ['medical'],
    stages: stages.map(({ closesOn, cancelled, stage }) => ({
      stage: stage ?? 'nomination',
      day: day(-1),
      closesOn,
      cancelled: cancelled ?? false,
      DjenPublication: newObjectId(),
    })),
    lastDay: day(-1),
    ...extra,
  });
};

describe('prospecção: lista para assistente técnico', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      ProspectArea.deleteMany({}),
      ProspectProcess.deleteMany({}),
      CourtDivision.deleteMany({}),
      Lead.deleteMany({}),
      Party.deleteMany({}),
      Case.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('lista as etapas abertas das varas da área, sem impedimento, com retorno primeiro e advogados conhecidos', async () => {
    const assistant = await seedSession(['admin'], undefined, undefined, { practice: 'technical_assistant' });
    await seedSession(['operator'], assistant.tenant, undefined, {
      practice: 'court_expert',
      name: 'Maria Aparecida Souza',
      professionalRegistration: 'CRM/SP 12.345',
    });
    const other = await seedSession(['admin'], undefined, undefined, { practice: 'technical_assistant' });
    await assistant
      .as(request(app).post('/prospecting/areas'))
      .send({ ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ['medical'] })
      .expect(201);

    // Guarulhos is ~17 km from São Paulo, inside the radius; the division has no location (the municipality is used).
    const near = await CourtDivision.create({
      courtType: 'civil',
      name: '1ª Vara Cível de Guarulhos',
      court: 'TJSP',
      state: 'SP',
      city: 'Guarulhos',
      ibgeCode: GUARULHOS,
    });
    const far = await CourtDivision.create({
      courtType: 'civil',
      name: '1ª Vara Cível do Rio',
      court: 'TJRJ',
      state: 'RJ',
      city: 'Rio de Janeiro',
      ibgeCode: RIO,
    });

    const p1 = await prospectProcess(near._id, [{ closesOn: day(10) }], {
      parties: [
        { name: 'João', side: 'plaintiff' },
        { name: 'Empresa', side: 'defendant' },
      ],
      lawyers: [
        { name: 'Dr. Fulano', oab: '123.456', state: 'SP', side: 'plaintiff' },
        { name: 'Dra. Sem OAB', oab: '', state: 'SP', side: 'defendant' },
      ],
    });
    const unconfirmed = await prospectProcess(near._id, [{ closesOn: day(3) }], { specialties: [] });
    await prospectProcess(near._id, [{ closesOn: day(-1) }]); // stage closed
    await prospectProcess(near._id, [{ closesOn: day(1), cancelled: true }]); // cancelled
    await prospectProcess(far._id, [{ closesOn: day(5) }]); // outside the radius
    await prospectProcess(near._id, [{ closesOn: day(5) }], { specialties: ['accounting'] }); // other specialty
    // The office's expert with the same registration: out of the list.
    await prospectProcess(near._id, [{ closesOn: day(6) }], {
      experts: [
        { name: 'Maria Souza', registration: 'crm-sp 12345', reserve: false, keys: personNameKeys('Maria Souza') },
      ],
    });
    // Same name, other registration: stays with a warning.
    const homonym = await prospectProcess(
      near._id,
      [{ closesOn: day(40) }, { closesOn: day(20), stage: 'report_filed' }],
      {
        experts: [
          {
            name: 'MARIA APARECIDA SOUZA',
            registration: '99999',
            reserve: false,
            keys: personNameKeys('MARIA APARECIDA SOUZA'),
          },
        ],
      },
    );
    const followUp = await prospectProcess(near._id, [{ closesOn: day(30) }]);
    await Lead.create({
      Tenant: assistant.tenant,
      processNumber: followUp.processNumber,
      status: 'analyzing',
      User: assistant.user._id,
      followUpOn: today,
    });
    // Another office's lead on p1: neither its follow-up nor its status reach this office.
    await Lead.create({
      Tenant: other.tenant,
      processNumber: p1.processNumber,
      status: 'discarded',
      followUpOn: day(-5),
    });

    const lawyer = await Party.create({ Tenant: assistant.tenant, type: 'lawyer', name: 'Fulano', oab: 'SP123456' });
    const otherLawyer = await Party.create({ Tenant: other.tenant, type: 'lawyer', name: 'Fulano', oab: 'SP123456' });
    const service = (tenant: ObjectId, partyId: ObjectId) =>
      Case.create({
        Tenant: tenant,
        processNumber: `9${String(Math.random()).slice(2, 9)}-00.2026.5.02.0001`,
        courtType: 'labor',
        serviceType: 'expert_examination',
        phase: 'awaiting_scheduling',
        subject: 'Insalubridade',
        parties: [{ Party: partyId, side: 'plaintiff', type: 'lawyer', name: 'Fulano' }],
      });
    await service(assistant.tenant, lawyer._id);
    await service(assistant.tenant, lawyer._id);
    await service(other.tenant, otherLawyer._id);

    const list = await assistant.as(request(app).get('/prospecting/assistance')).expect(200);
    expect(list.body.data.total).toBe(4);
    expect(list.body.data.needsArea).toBeUndefined();
    expect(list.body.data.items.map((item: { processNumber: string }) => item.processNumber)).toEqual([
      followUp.processNumber,
      unconfirmed.processNumber,
      p1.processNumber,
      homonym.processNumber,
    ]);
    const [first, second, third, fourth] = list.body.data.items;
    expect(first.lead).toEqual({
      status: 'analyzing',
      user: { id: assistant.user.id, name: assistant.user.name },
      followUpOn: today,
    });
    expect(second.specialties).toEqual([]);
    expect(third).toMatchObject({
      court: 'TJSP',
      division: { id: near.id, name: '1ª Vara Cível de Guarulhos', city: 'Guarulhos', state: 'SP' },
      stage: { stage: 'nomination', closesOn: day(10) },
      specialties: ['medical'],
      parties: [
        { name: 'João', side: 'plaintiff' },
        { name: 'Empresa', side: 'defendant' },
      ],
      lawyers: [
        { name: 'Dr. Fulano', oab: '123.456', state: 'SP', side: 'plaintiff', workedWith: 2 },
        { name: 'Dra. Sem OAB', oab: '', state: 'SP', side: 'defendant', workedWith: 0 },
      ],
      experts: [],
    });
    expect(third.lead).toBeUndefined();
    expect(third.impediment).toBeUndefined();
    expect(third.division.distanceKm).toBeGreaterThan(5);
    expect(third.division.distanceKm).toBeLessThan(30);
    expect(fourth).toMatchObject({
      impediment: 'possible',
      stage: { stage: 'report_filed', closesOn: day(20) },
      experts: [{ name: 'MARIA APARECIDA SOUZA', registration: '99999', reserve: false }],
    });

    const hidden = await assistant.as(request(app).get('/prospecting/assistance?hideUnconfirmed=true')).expect(200);
    expect(hidden.body.data.total).toBe(3);
    expect(hidden.body.data.items.map((item: { processNumber: string }) => item.processNumber)).not.toContain(
      unconfirmed.processNumber,
    );

    // The office set the specialty: it is no longer "a confirmar".
    await Lead.create({
      Tenant: assistant.tenant,
      processNumber: unconfirmed.processNumber,
      status: 'new',
      specialty: 'medical',
    });
    const confirmed = await assistant.as(request(app).get('/prospecting/assistance?hideUnconfirmed=true')).expect(200);
    expect(confirmed.body.data.total).toBe(4);
    expect(
      confirmed.body.data.items.find(
        (item: { processNumber: string }) => item.processNumber === unconfirmed.processNumber,
      ).specialties,
    ).toEqual(['medical']);

    const page = await assistant.as(request(app).get('/prospecting/assistance?page=2&limit=2')).expect(200);
    expect(page.body.data.total).toBe(4);
    expect(page.body.data.items.map((item: { processNumber: string }) => item.processNumber)).toEqual([
      p1.processNumber,
      homonym.processNumber,
    ]);

    const analyzing = await assistant.as(request(app).get('/prospecting/assistance?status=analyzing')).expect(200);
    expect(analyzing.body.data.items.map((item: { processNumber: string }) => item.processNumber)).toEqual([
      followUp.processNumber,
    ]);
    const fresh = await assistant.as(request(app).get('/prospecting/assistance?status=new')).expect(200);
    expect(fresh.body.data.total).toBe(3);

    // A discarded lead leaves the list unless asked for.
    await Lead.updateOne(
      { Tenant: assistant.tenant, processNumber: p1.processNumber },
      { status: 'discarded' },
      { upsert: true },
    );
    const withoutDiscarded = await assistant.as(request(app).get('/prospecting/assistance')).expect(200);
    expect(withoutDiscarded.body.data.total).toBe(3);
    const discarded = await assistant.as(request(app).get('/prospecting/assistance?status=discarded')).expect(200);
    expect(discarded.body.data.items.map((item: { processNumber: string }) => item.processNumber)).toEqual([
      p1.processNumber,
    ]);
  });

  it('sem área pede o cadastro; o escritório inteiro com scope=office e para quem não tem atuação', async () => {
    const owner = await seedSession(['admin'], undefined, undefined, { practice: 'technical_assistant' });
    const colleague = await seedSession(['operator'], owner.tenant, undefined, { practice: 'technical_assistant' });
    const manager = await seedSession(['admin'], owner.tenant, undefined, { practice: 'none' });
    const division = await CourtDivision.create({
      courtType: 'civil',
      name: '2ª Vara Cível de São Paulo',
      court: 'TJSP',
      state: 'SP',
      city: 'São Paulo',
      ibgeCode: SAO_PAULO,
      location: { lat: -23.55, lng: -46.63 },
    });
    await prospectProcess(division._id, [{ closesOn: day(2) }]);

    const noArea = await owner.as(request(app).get('/prospecting/assistance')).expect(200);
    expect(noArea.body.data).toEqual({ items: [], total: 0, needsArea: true });

    await owner
      .as(request(app).post('/prospecting/areas'))
      .send({ ibgeCode: SAO_PAULO, radiusKm: 30, specialties: [] })
      .expect(201);
    const mine = await owner.as(request(app).get('/prospecting/assistance')).expect(200);
    expect(mine.body.data.total).toBe(1);
    expect(mine.body.data.items[0].division.distanceKm).toBeLessThan(5);

    expect((await colleague.as(request(app).get('/prospecting/assistance'))).body.data.needsArea).toBe(true);
    const office = await colleague.as(request(app).get('/prospecting/assistance?scope=office')).expect(200);
    expect(office.body.data.total).toBe(1);
    expect((await manager.as(request(app).get('/prospecting/assistance'))).body.data.total).toBe(1);

    await owner.as(request(app).get('/prospecting/assistance?scope=all')).expect(400);
  });
});
