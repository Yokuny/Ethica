import crypto from 'node:crypto';
import {
  createCaseSchema,
  type Permissions,
  type Practice,
  type ProspectStage,
  personNameKeys,
  type Role,
  SPECIALTIES,
} from '@fielddesk/contracts';
import type { ProspectProcessDocument, TenantDocument } from '@fielddesk/db';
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
} from '@fielddesk/db';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { env } from '../../config/env.config.js';

const DEVICE = 'test-agent';
const app = buildApp();
const SAO_PAULO = 3550308;
const RIO = 3304557;
const ALL_SPECIALTIES = [...SPECIALTIES];
const GUARULHOS = 3518800;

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
        // The complete package (AD-329) in every test office but the one that checks its absence.
        prospectingUntil: new Date(Date.now() + 30 * 86_400_000),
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

  it('sem o pacote completo toda rota responde 403 prospecting_required (AD-329)', async () => {
    const admin = await seedSession(['admin']);
    await Tenant.updateOne({ _id: admin.tenant }, { prospectingUntil: new Date(Date.now() - 1000) });
    const blocked = await admin.as(request(app).get('/prospecting/areas'));
    expect([blocked.status, blocked.body.message]).toEqual([403, 'prospecting_required']);
    const assistance = await admin.as(request(app).get('/prospecting/assistance'));
    expect(assistance.status).toBe(403);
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
      .send({ kind: 'radius', ibgeCode: 1, radiusKm: 30, specialties: ALL_SPECIALTIES });
    expect(unknown.status).toBe(400);
    expect(unknown.body.message).toBe('municipality_not_found');

    const created = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ['medical'] });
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
      .send({ kind: 'radius', ibgeCode: RIO, radiusKm: 20, specialties: ALL_SPECIALTIES });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ id, state: 'RJ', city: 'Rio de Janeiro', radiusKm: 20, divisions: 0 });
    expect(updated.body.data.courts).toEqual(expect.arrayContaining(['TRT1', 'TJRJ']));

    await operator.as(request(app).delete(`/prospecting/areas/${id}`)).expect(204);
    const empty = await operator.as(request(app).get('/prospecting/areas')).expect(200);
    expect(empty.body.data).toEqual({ areas: [], pendingOrgans: [] });
  });

  it('área do estado inteiro e de cidades com comarca; especialidade vazia é recusada; trocar o tipo limpa o anterior', async () => {
    const operator = await seedSession(['operator']);
    const division = (name: string, city: string, ibgeCode?: number) =>
      CourtDivision.create({
        courtType: 'civil',
        name,
        court: 'TJSP',
        state: 'SP',
        city,
        ...(ibgeCode && { ibgeCode }),
      });
    await division('1ª Vara Cível de Guarulhos', 'Guarulhos', GUARULHOS);
    await division('2ª Vara Cível de Guarulhos', 'Guarulhos', GUARULHOS);
    await division('1ª Vara Cível de São Paulo', 'São Paulo', SAO_PAULO);
    await division('Vara de Lugar Nenhum', 'Lugar Nenhum');
    await CourtDivision.create({
      courtType: 'civil',
      name: '1ª Vara Cível do Rio',
      court: 'TJRJ',
      state: 'RJ',
      city: 'Rio de Janeiro',
      ibgeCode: RIO,
    });

    const cities = await operator.as(request(app).get('/prospecting/district-cities?state=SP')).expect(200);
    expect(cities.body.data).toEqual([
      { ibgeCode: GUARULHOS, name: 'Guarulhos' },
      { ibgeCode: SAO_PAULO, name: 'São Paulo' },
    ]);
    await operator.as(request(app).get('/prospecting/district-cities?state=XX')).expect(400);

    const noSpecialty = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'state', state: 'SP', specialties: [] });
    expect(noSpecialty.status).toBe(400);
    await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'state', state: 'SP', radiusKm: 30, specialties: ['medical'] })
      .expect(400);

    const whole = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'state', state: 'SP', specialties: ['medical'] })
      .expect(201);
    expect(whole.body.data).toMatchObject({ kind: 'state', state: 'SP', specialties: ['medical'], divisions: 4 });
    expect(whole.body.data.courts).toEqual(expect.arrayContaining(['TRT2', 'TRT15', 'TJSP']));
    expect(whole.body.data.courts).not.toContain('TJRJ');

    // A city of another state is refused.
    const wrongState = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'cities', state: 'SP', ibgeCodes: [GUARULHOS, RIO], specialties: ['medical'] });
    expect(wrongState.status).toBe(400);
    expect(wrongState.body.message).toBe('invalid_data');

    const listed = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'cities', state: 'SP', ibgeCodes: [SAO_PAULO, GUARULHOS, SAO_PAULO], specialties: ['medical'] })
      .expect(201);
    expect(listed.body.data).toMatchObject({
      kind: 'cities',
      state: 'SP',
      cities: [
        { ibgeCode: GUARULHOS, name: 'Guarulhos' },
        { ibgeCode: SAO_PAULO, name: 'São Paulo' },
      ],
      divisions: 3,
    });
    expect(listed.body.data.courts).toEqual(expect.arrayContaining(['TJSP']));

    // From a radius to a whole state: the radius fields go away.
    const radius = await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: RIO, radiusKm: 30, specialties: ['medical'] })
      .expect(201);
    const changed = await operator
      .as(request(app).put(`/prospecting/areas/${radius.body.data.id}`))
      .send({ kind: 'state', state: 'RJ', specialties: ['medical'] })
      .expect(200);
    expect(changed.body.data).toMatchObject({ kind: 'state', state: 'RJ', divisions: 1 });
    const saved = await ProspectArea.findById(radius.body.data.id).lean();
    expect(saved).toMatchObject({ kind: 'state', state: 'RJ' });
    expect(saved).not.toHaveProperty('radiusKm');
    expect(saved).not.toHaveProperty('location');
    expect(saved).not.toHaveProperty('ibgeCode');
  });

  it('não vê nem mexe na área de outra pessoa; sem permissão é 403', async () => {
    const owner = await seedSession(['operator']);
    const colleague = await seedSession(['admin'], owner.tenant);
    const without = await seedSession(['operator'], owner.tenant, { expert_cases: ['view'] });
    const created = await owner
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ALL_SPECIALTIES })
      .expect(201);
    const id = created.body.data.id;

    expect((await colleague.as(request(app).get('/prospecting/areas'))).body.data.areas).toEqual([]);
    const edit = await colleague
      .as(request(app).put(`/prospecting/areas/${id}`))
      .send({ kind: 'radius', ibgeCode: RIO, radiusKm: 30, specialties: ALL_SPECIALTIES });
    expect(edit.status).toBe(404);
    expect(edit.body.message).toBe('not_found');
    await colleague.as(request(app).delete(`/prospecting/areas/${id}`)).expect(404);
    expect(await ProspectArea.countDocuments({ _id: id, city: 'São Paulo' })).toBe(1);

    await without.as(request(app).get('/prospecting/areas')).expect(403);
    await without.as(request(app).get('/prospecting/municipalities?state=SP')).expect(403);
    await without
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ALL_SPECIALTIES })
      .expect(403);
  });

  it('a cidade do órgão cria a vara e a liga à publicação e ao processo; o mesmo nome em outro tribunal é 409', async () => {
    const operator = await seedSession(['operator']);
    const orgName = 'VARA DO TRABALHO DE ALGUM LUGAR';
    const pub = await publication('TRT2', 10, orgName, '0000001-00.2026.5.02.0001');
    await publication('TJRJ', 20, 'Vara Cível do Rio', '0000003-00.2026.8.19.0001');

    // Only the courts of the person's own areas: without an area, none; an area in São Paulo does not reach TJRJ.
    const noArea = await operator
      .as(request(app).post('/prospecting/organs'))
      .send({ court: 'TRT2', organId: 10, ibgeCode: SAO_PAULO });
    expect(noArea.status).toBe(400);
    expect(noArea.body.message).toBe('invalid_data');
    const colleague = await seedSession(['operator'], operator.tenant);
    await colleague
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: RIO, radiusKm: 30, specialties: ALL_SPECIALTIES })
      .expect(201);
    await operator
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ALL_SPECIALTIES })
      .expect(201);
    const outside = await operator
      .as(request(app).post('/prospecting/organs'))
      .send({ court: 'TJRJ', organId: 20, ibgeCode: RIO });
    expect(outside.status).toBe(400);
    expect(outside.body.message).toBe('invalid_data');
    expect(await CourtDivision.countDocuments({})).toBe(0);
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
      DjenPublication.deleteMany({}),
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
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ['medical'] })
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
        // "CRM/SP 12.345" written with the UF after the number.
        { name: 'Maria Souza', registration: 'CRM 12345/SP', reserve: false, keys: personNameKeys('Maria Souza') },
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
    // AD-344: a party of the office matches the process party by the name, without case or accent.
    const company = await Party.create({ Tenant: assistant.tenant, type: 'party', name: 'EMPRÉSA' });
    await service(assistant.tenant, company._id);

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
      courtType: 'civil',
      division: { id: near.id, name: '1ª Vara Cível de Guarulhos', city: 'Guarulhos', state: 'SP' },
      stage: { stage: 'nomination', closesOn: day(10) },
      specialties: ['medical'],
    });
    // The parties, lawyers and experts are on the details page, with the office's services in common (not another office's).
    expect(third.parties).toBeUndefined();
    expect(third.lawyers).toBeUndefined();
    expect(third.experts).toBeUndefined();
    const details = await assistant.as(request(app).get(`/prospecting/leads/${p1.processNumber}`)).expect(200);
    expect(details.body.data).toMatchObject({
      parties: [
        { name: 'João', side: 'plaintiff', workedWith: 0 },
        { name: 'Empresa', side: 'defendant', workedWith: 1 },
      ],
      lawyers: [
        { name: 'Dr. Fulano', oab: '123.456', state: 'SP', side: 'plaintiff', workedWith: 2 },
        { name: 'Dra. Sem OAB', oab: '', state: 'SP', side: 'defendant', workedWith: 0 },
      ],
    });
    expect(third.lead).toBeUndefined();
    expect(third.impediment).toBeUndefined();
    expect(third.division.distanceKm).toBeGreaterThan(5);
    expect(third.division.distanceKm).toBeLessThan(30);
    expect(fourth).toMatchObject({ impediment: 'possible', stage: { stage: 'report_filed', closesOn: day(20) } });
    const named = await assistant.as(request(app).get(`/prospecting/leads/${fourth.processNumber}`)).expect(200);
    expect(named.body.data.experts).toEqual([{ name: 'MARIA APARECIDA SOUZA', registration: '99999', reserve: false }]);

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

    // The area of an inactive person does not count for the office.
    const former = await User.create({
      name: 'Ex-colega',
      practice: 'technical_assistant',
      email: 'ex-area@x.com',
      Tenant: owner.tenant,
      role: ['operator'],
      active: false,
    });
    await ProspectArea.create({
      Tenant: owner.tenant,
      User: former._id,
      kind: 'radius',
      ibgeCode: SAO_PAULO,
      state: 'SP',
      city: 'São Paulo',
      location: { lat: -23.55, lng: -46.63 },
      radiusKm: 30,
      specialties: ALL_SPECIALTIES,
    });
    const formerOnly = await colleague.as(request(app).get('/prospecting/assistance?scope=office')).expect(200);
    expect(formerOnly.body.data).toEqual({ items: [], total: 0, needsArea: true });

    await owner
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ALL_SPECIALTIES })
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

describe('prospecção: funil da oportunidade', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      ProspectArea.deleteMany({}),
      ProspectProcess.deleteMany({}),
      CourtDivision.deleteMany({}),
      Lead.deleteMany({}),
      Case.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  const lead = (processNumber: string) => `/prospecting/leads/${processNumber}`;

  it('cria e move a oportunidade, descarta, reabre e fecha com o serviço do escritório', async () => {
    const owner = await seedSession(['admin'], undefined, undefined, { practice: 'technical_assistant' });
    const colleague = await seedSession(['operator'], owner.tenant);
    const inactive = await User.create({
      name: 'Ex-colega',
      practice: 'none',
      email: 'ex-funil@x.com',
      Tenant: owner.tenant,
      role: ['operator'],
      active: false,
    });
    const outsider = await seedSession(['admin']);
    const division = await CourtDivision.create({
      courtType: 'civil',
      name: '3ª Vara Cível de São Paulo',
      court: 'TJSP',
      state: 'SP',
      city: 'São Paulo',
      ibgeCode: SAO_PAULO,
    });
    const { processNumber } = await prospectProcess(division._id, [{ closesOn: day(5) }]);

    await owner
      .as(request(app).put(lead('0009999-00.2026.8.26.0001')))
      .send({ status: 'analyzing' })
      .expect(404);
    await owner
      .as(request(app).put(lead('123')))
      .send({})
      .expect(400);

    const created = await owner
      .as(request(app).put(lead(processNumber)))
      .send({
        status: 'analyzing',
        userId: colleague.user.id,
        notes: 'ligar',
        followUpOn: day(2),
        proposalCents: 150000,
      })
      .expect(200);
    expect(created.body.data).toMatchObject({
      processNumber,
      status: 'analyzing',
      userId: colleague.user.id,
      notes: 'ligar',
      followUpOn: day(2),
      proposalCents: 150000,
    });

    const moved = await owner
      .as(request(app).put(lead(processNumber)))
      .send({ status: 'contacted', notes: '', followUpOn: null, specialty: 'medical', stage: 'nomination' })
      .expect(200);
    expect(moved.body.data).toMatchObject({ status: 'contacted', userId: colleague.user.id, specialty: 'medical' });
    expect(moved.body.data.notes).toBeUndefined();
    expect(moved.body.data.followUpOn).toBeUndefined();
    expect(await Lead.countDocuments({ processNumber })).toBe(1);

    // Only active members of the office answer for a lead.
    for (const userId of [inactive.id, outsider.user.id]) {
      await owner
        .as(request(app).put(lead(processNumber)))
        .send({ userId })
        .expect(400);
    }
    // The responsible deactivated since: the form sends the same person back and the lead still saves.
    await User.updateOne({ _id: colleague.user._id }, { active: false });
    const kept = await owner
      .as(request(app).put(lead(processNumber)))
      .send({ userId: colleague.user.id, status: 'contacted' })
      .expect(200);
    expect(kept.body.data).toMatchObject({ userId: colleague.user.id, status: 'contacted' });
    await User.updateOne({ _id: colleague.user._id }, { active: true });
    await owner
      .as(request(app).put(lead(processNumber)))
      .send({ status: 'closed' })
      .expect(400);

    // Another office's lead of the same process is its own.
    await outsider
      .as(request(app).put(lead(processNumber)))
      .send({})
      .expect(200);
    expect((await Lead.findOne({ Tenant: outsider.tenant, processNumber }).lean())?.status).toBe('new');

    const discarded = await owner.as(request(app).post(`${lead(processNumber)}/discard`)).expect(200);
    expect(discarded.body.data.status).toBe('discarded');
    expect(discarded.body.data.discardedAt).toBeDefined();
    const again = await owner.as(request(app).post(`${lead(processNumber)}/discard`)).expect(200);
    expect(again.body.data.discardedAt).toBe(discarded.body.data.discardedAt);
    await owner
      .as(request(app).put(lead(processNumber)))
      .send({ notes: 'x' })
      .expect(409);
    const reopened = await owner
      .as(request(app).put(lead(processNumber)))
      .send({ status: 'new' })
      .expect(200);
    expect(reopened.body.data.status).toBe('new');
    expect(reopened.body.data.discardedAt).toBeUndefined();

    const assistance = (
      tenant: ObjectId,
      number: string,
      serviceType: 'technical_assistance' | 'expert_examination' = 'technical_assistance',
    ) =>
      Case.create({
        Tenant: tenant,
        processNumber: number,
        serviceType,
        phase: serviceType === 'technical_assistance' ? 'hired' : 'awaiting_scheduling',
        courtType: 'civil',
        subject: 'Assistência técnica',
      });
    const othersCase = await assistance(outsider.tenant, processNumber);
    const otherProcess = await assistance(owner.tenant, '0001111-00.2026.8.26.0001');
    const examination = await assistance(owner.tenant, processNumber, 'expert_examination');
    for (const caseId of [othersCase.id, otherProcess.id, examination.id, newObjectId().toString()]) {
      const refused = await owner
        .as(request(app).post(`${lead(processNumber)}/close`))
        .send({ caseId, client: 'plaintiff' })
        .expect(404);
      expect(refused.body.message).toBe('not_found');
    }
    await examination.deleteOne(); // one service per process number in the office
    const service = await assistance(owner.tenant, processNumber);
    const closed = await owner
      .as(request(app).post(`${lead(processNumber)}/close`))
      .send({ caseId: service.id, client: 'defendant' })
      .expect(200);
    expect(closed.body.data).toMatchObject({ status: 'closed', caseId: service.id, client: 'defendant' });
    expect(closed.body.data.closedAt).toBeDefined();

    // Closing again: the same service changes nothing, another one is a conflict.
    const same = await owner
      .as(request(app).post(`${lead(processNumber)}/close`))
      .send({ caseId: service.id, client: 'plaintiff' })
      .expect(200);
    expect(same.body.data).toMatchObject({ client: 'defendant', closedAt: closed.body.data.closedAt });
    const second = await owner
      .as(request(app).post(`${lead(processNumber)}/close`))
      .send({ caseId: otherProcess.id, client: 'plaintiff' })
      .expect(409);
    expect(second.body.message).toBe('request_conflict');

    // Service deleted (AD-338): the lead keeps closed without the link and can be closed with a new service.
    await Lead.updateOne({ Tenant: owner.tenant, processNumber }, { $unset: { Case: 1 } });
    const relinked = await owner
      .as(request(app).post(`${lead(processNumber)}/close`))
      .send({ caseId: service.id, client: 'defendant' })
      .expect(200);
    expect(relinked.body.data).toMatchObject({ status: 'closed', caseId: service.id, client: 'defendant' });

    // The list item carries what the funnel form edits.
    await ProspectArea.create({
      Tenant: owner.tenant,
      User: owner.user._id,
      kind: 'radius',
      ibgeCode: SAO_PAULO,
      state: 'SP',
      city: 'São Paulo',
      location: { lat: -23.55, lng: -46.63 },
      radiusKm: 30,
      specialties: ALL_SPECIALTIES,
    });
    const listed = await owner.as(request(app).get('/prospecting/assistance?status=closed')).expect(200);
    expect(listed.body.data.items[0].lead).toEqual({
      status: 'closed',
      user: { id: colleague.user.id, name: colleague.user.name },
      proposalCents: 150000,
      specialty: 'medical',
      stage: 'nomination',
      client: 'defendant',
      caseId: service.id,
    });

    // A closed lead only takes notes and is not discarded.
    await owner
      .as(request(app).put(lead(processNumber)))
      .send({ notes: 'contrato assinado' })
      .expect(200);
    const locked = await owner
      .as(request(app).put(lead(processNumber)))
      .send({ status: 'analyzing' })
      .expect(409);
    expect(locked.body.message).toBe('request_conflict');
    await owner.as(request(app).post(`${lead(processNumber)}/discard`)).expect(409);
  });

  it('descartar e fechar pedem a permissão de cada ação', async () => {
    const owner = await seedSession(['admin']);
    const operator = await seedSession(['operator'], owner.tenant);
    const division = await CourtDivision.create({
      courtType: 'civil',
      name: '4ª Vara Cível de São Paulo',
      court: 'TJSP',
      state: 'SP',
      city: 'São Paulo',
      ibgeCode: SAO_PAULO,
    });
    const { processNumber } = await prospectProcess(division._id, [{ closesOn: day(5) }]);
    await operator
      .as(request(app).put(lead(processNumber)))
      .send({ status: 'analyzing' })
      .expect(200);
    await operator.as(request(app).post(`${lead(processNumber)}/discard`)).expect(403);
    await operator
      .as(request(app).post(`${lead(processNumber)}/close`))
      .send({ caseId: newObjectId().toString(), client: 'plaintiff' })
      .expect(403);
    await operator.as(request(app).get(`${lead(processNumber)}/prefill`)).expect(403);
  });

  it('abre o processo com a oportunidade, sem vara e sem etapa aberta; desconhecido é 404, sem o pacote 403', async () => {
    const owner = await seedSession(['operator'], undefined, undefined, { name: 'Ana Souza' });
    const division = await CourtDivision.create({
      courtType: 'civil',
      name: '3ª Vara Cível de São Paulo',
      court: 'TJSP',
      state: 'SP',
      city: 'São Paulo',
      ibgeCode: SAO_PAULO,
    });
    const { processNumber } = await prospectProcess(division._id, [{ closesOn: day(9) }, { closesOn: day(4) }], {
      className: 'Procedimento Comum Cível',
      parties: [{ name: 'Maria', side: 'plaintiff' }],
      lawyers: [{ name: 'Dr. Lima', oab: '123456', state: 'SP', side: 'defendant' }],
      experts: [{ name: 'Ana Souza', reserve: false, keys: personNameKeys('Ana Souza') }],
    });
    await DjenPublication.create({
      djenId: 9001,
      court: 'TJSP',
      orgId: 1,
      orgName: 'Vara',
      processNumber,
      day: day(-1),
      kind: 'Intimação',
      text: 'Nomeio como perita Ana Souza',
      link: 'https://exemplo/1',
    });
    await Lead.create({
      Tenant: owner.tenant,
      processNumber,
      status: 'contacted',
      User: owner.user._id,
      notes: 'ligar',
    });

    const { body } = await owner.as(request(app).get(lead(processNumber))).expect(200);
    expect(body.data).toMatchObject({
      processNumber,
      court: 'TJSP',
      courtType: 'civil',
      className: 'Procedimento Comum Cível',
      orgName: 'Vara',
      division: { name: '3ª Vara Cível de São Paulo', city: 'São Paulo', state: 'SP' },
      stage: { stage: 'nomination', closesOn: day(4) },
      specialties: ['medical'],
      parties: [{ name: 'Maria', side: 'plaintiff', workedWith: 0 }],
      lawyers: [{ name: 'Dr. Lima', oab: '123456', state: 'SP', side: 'defendant', workedWith: 0 }],
      experts: [{ name: 'Ana Souza', reserve: false }],
      impediment: 'possible',
      publications: [
        { day: day(-1), link: 'https://exemplo/1', text: 'Nomeio como perita Ana Souza', cancelled: false },
      ],
      lead: { status: 'contacted', notes: 'ligar', user: { id: owner.user.id, name: 'Ana Souza' } },
    });
    expect(body.data.stages).toHaveLength(2);

    // Reached from the expert tab: an organ not yet placed and every deadline passed.
    const { processNumber: closed } = await prospectProcess(division._id, [{ closesOn: day(-3) }]);
    await ProspectProcess.updateOne({ processNumber: closed }, { $unset: { CourtDivision: 1 } });
    const other = await owner.as(request(app).get(lead(closed))).expect(200);
    expect(other.body.data.division).toBeUndefined();
    expect(other.body.data.stage).toBeUndefined();
    expect(other.body.data.lead).toBeUndefined();
    expect(other.body.data.publications).toEqual([]);

    await owner.as(request(app).get(lead('0009999-00.2026.8.26.0001'))).expect(404);
    await Tenant.updateOne({ _id: owner.tenant }, { prospectingUntil: new Date(Date.now() - 1000) });
    await owner.as(request(app).get(lead(processNumber))).expect(403);
  });

  it('preenche o serviço de assistência técnica dentro dos limites do cadastro', async () => {
    const owner = await seedSession(['admin']);
    const longName = `${'Vara Cível '.repeat(14)}de Campinas`; // 165 characters
    const division = await CourtDivision.create({
      courtType: 'labor',
      name: longName,
      court: 'TRT15',
      state: 'SP',
      city: 'Campinas',
      ibgeCode: 3509502,
    });
    const parties = Array.from({ length: 40 }, (_, index) => ({
      name: `Parte ${index + 1}`,
      side: index % 2 ? ('defendant' as const) : ('plaintiff' as const),
    }));
    const { processNumber } = await prospectProcess(division._id, [{ closesOn: day(5) }], {
      court: 'TRT15',
      className: 'Ação Trabalhista - Rito Ordinário',
      parties: [{ name: '   ', side: 'plaintiff' }, ...parties],
    });

    const { body } = await owner.as(request(app).get(`/prospecting/leads/${processNumber}/prefill`)).expect(200);
    expect(body.data).toMatchObject({
      serviceType: 'technical_assistance',
      phase: 'assistance_fee_proposal',
      processNumber,
      courtType: 'labor',
      court: 'TRT15',
      district: 'Campinas',
      subject: 'Ação Trabalhista - Rito Ordinário',
    });
    expect(body.data.division.length).toBeLessThanOrEqual(120);
    expect(body.data.parties).toHaveLength(30);
    expect(body.data.parties[0]).toEqual({ side: 'plaintiff', type: 'party', name: 'Parte 1' });
    expect(body.data.parties.some((party: { client?: boolean }) => party.client)).toBe(false);
    expect(createCaseSchema.safeParse(body.data).success).toBe(true);

    // Without a division: the organ's name, cut; lawyers by side with a valid OAB or none, without a side left out.
    const { processNumber: other } = await prospectProcess(division._id, [{ closesOn: day(5) }], {
      court: 'TJSP-COURT-CODE-TOO-LONG',
      orgName: 'Ó'.repeat(150),
      parties: [{ name: 'Maria', side: 'plaintiff' }],
      lawyers: [
        { name: 'Dr. Válido', oab: '123.456', state: 'SP', side: 'plaintiff' },
        { name: 'Dr. Torto', oab: 'ABC-99999999', state: 'SP', side: 'defendant' },
        { name: 'Dr. Sem Lado', oab: '1', state: 'SP' },
      ],
    });
    await ProspectProcess.updateOne({ processNumber: other }, { $unset: { CourtDivision: 1, className: 1 } });
    const second = await owner.as(request(app).get(`/prospecting/leads/${other}/prefill`)).expect(200);
    expect(second.body.data).toMatchObject({
      court: 'TJSP-COURT-CODE-TOO-',
      courtType: 'civil',
      division: 'Ó'.repeat(120),
      subject: 'Assistência técnica',
      parties: [
        { side: 'plaintiff', type: 'party', name: 'Maria' },
        { side: 'plaintiff', type: 'lawyer', name: 'Dr. Válido', oab: 'SP123456' },
        { side: 'defendant', type: 'lawyer', name: 'Dr. Torto' },
      ],
    });
    expect(second.body.data.district).toBeUndefined();
    expect(createCaseSchema.safeParse(second.body.data).success).toBe(true);

    await owner.as(request(app).get('/prospecting/leads/0009999-00.2026.8.26.0001/prefill')).expect(404);
  });
});

describe('prospecção: lista para perito', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterEach(async () => {
    await Promise.all([
      ProspectArea.deleteMany({}),
      DjenPublication.deleteMany({}),
      CourtDivision.deleteMany({}),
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

  let expertSeq = 0;
  type Expert = { name: string; registration?: string; reserve?: boolean };
  const named = (offset: number, experts: Expert[], extra: Record<string, unknown> = {}) => {
    expertSeq += 1;
    djenId += 1;
    return DjenPublication.create({
      djenId,
      court: 'TJSP',
      orgId: 500 + expertSeq,
      orgName: 'Foro de Guarulhos - 1ª Vara Cível',
      processNumber: `00${String(expertSeq).padStart(5, '0')}-00.2026.8.26.0224`,
      day: day(offset),
      kind: 'Intimação',
      text: 'Despacho sem o nome.',
      experts: experts.map(({ name, registration, reserve }) => ({
        name,
        ...(registration && { registration }),
        reserve: reserve ?? false,
        keys: personNameKeys(name),
      })),
      ...extra,
    });
  };
  const area = (session: Awaited<ReturnType<typeof seedSession>>) =>
    session
      .as(request(app).post('/prospecting/areas'))
      .send({ kind: 'radius', ibgeCode: SAO_PAULO, radiusKm: 30, specialties: ALL_SPECIALTIES })
      .expect(201);

  it('casa o nome sem acento e sem o nome do meio, marca homônimo e impedimento, só do escritório e dos 15 dias', async () => {
    const me = await seedSession(['admin'], undefined, undefined, {
      practice: 'court_expert',
      name: 'José Antônio da Silva',
      professionalRegistration: 'CREA-SP 123.456',
    });
    const colleague = await seedSession(['operator'], me.tenant, undefined, { practice: 'both', name: 'Ana Lima' });
    await seedSession(['operator'], me.tenant, undefined, { practice: 'technical_assistant', name: 'Paulo Reis' });
    const outsider = await seedSession(['admin'], undefined, undefined, { name: 'Carlos Pereira' });
    await area(me);
    await area(outsider);

    const division = await CourtDivision.create({
      courtType: 'civil',
      name: '1ª Vara Cível de Guarulhos',
      court: 'TJSP',
      state: 'SP',
      city: 'Guarulhos',
      ibgeCode: GUARULHOS,
    });
    const prefix = 'Vistos. '.repeat(100);
    const nominated = await named(-1, [{ name: 'JOSE SILVA', registration: 'crea sp 123456' }], {
      CourtDivision: division._id,
      className: 'Procedimento Comum Cível',
      link: 'https://example.test/certidao/1',
      text: `${prefix}Nomeio como perito o engenheiro JOSE   SILVA, que deverá apresentar proposta.${'Fim. '.repeat(100)}`,
      lawyers: [
        { name: 'Dr. Fulano', oab: '111.222', state: 'SP', side: 'plaintiff' },
        { name: 'Dra. Nova', oab: '999', state: 'SP' },
      ],
    });
    const reserve = await named(-2, [{ name: 'José Antônio da Silva', reserve: true }]);
    const colleagues = await named(-3, [
      { name: 'Ana Lima', registration: 'CRM 1' },
      { name: 'Jose Antonio da Silva', registration: 'CREA-SP 999' },
    ]);
    await named(-16, [{ name: 'José Antônio da Silva' }]); // older than 15 days
    await named(-1, [{ name: 'José Antônio da Silva' }], { cancelledAt: new Date() }); // cancelled
    await named(-1, [{ name: 'José Antônio da Silva' }], { court: 'TJRJ' }); // court outside the area
    const outsiders = await named(-1, [{ name: 'Carlos Pereira' }]);

    const lawyer = await Party.create({ Tenant: me.tenant, type: 'lawyer', name: 'Fulano', oab: 'SP111222' });
    await Case.create({
      Tenant: me.tenant,
      processNumber: nominated.processNumber,
      serviceType: 'technical_assistance',
      phase: 'hired',
      courtType: 'civil',
      subject: 'Assistência técnica',
      parties: [{ Party: lawyer._id, side: 'plaintiff', type: 'lawyer', name: 'Fulano' }],
    });
    // Another office's assistance of the reserve process does not make an impediment here.
    await Case.create({
      Tenant: outsider.tenant,
      processNumber: reserve.processNumber,
      serviceType: 'technical_assistance',
      phase: 'hired',
      courtType: 'civil',
      subject: 'Assistência técnica',
    });

    const mine = await me.as(request(app).get('/prospecting/expert')).expect(200);
    expect(mine.body.data.total).toBe(3);
    expect(mine.body.data.needsArea).toBeUndefined();
    const [first, second, third] = mine.body.data.items;
    expect(first).toMatchObject({
      id: nominated.id,
      processNumber: nominated.processNumber,
      court: 'TJSP',
      courtType: 'civil',
      className: 'Procedimento Comum Cível',
      day: day(-1),
      link: 'https://example.test/certidao/1',
      orgName: 'Foro de Guarulhos - 1ª Vara Cível',
      division: { id: division.id, name: '1ª Vara Cível de Guarulhos', city: 'Guarulhos', state: 'SP' },
      matches: [{ userId: me.user.id, name: 'José Antônio da Silva', role: 'nominated', possibleHomonym: false }],
      impediment: true,
    });
    expect(first.lawyers).toBeUndefined();
    expect(first.excerpt.length).toBeLessThanOrEqual(400);
    expect(first.excerpt).toContain('JOSE   SILVA');
    expect(second).toMatchObject({
      id: reserve.id,
      orgName: 'Foro de Guarulhos - 1ª Vara Cível',
      excerpt: 'Despacho sem o nome.',
      matches: [{ userId: me.user.id, role: 'reserve', possibleHomonym: true }],
      impediment: false,
    });
    expect(second.division).toBeUndefined();
    // Same name with another registration: still listed, as a possible homonym; the colleague is not in `mine`.
    expect(third).toMatchObject({
      id: colleagues.id,
      matches: [{ userId: me.user.id, role: 'nominated', possibleHomonym: true }],
    });

    const page = await me.as(request(app).get('/prospecting/expert?page=2&limit=2')).expect(200);
    expect(page.body.data.total).toBe(3);
    expect(page.body.data.items.map((item: { id: string }) => item.id)).toEqual([colleagues.id]);

    const office = await colleague.as(request(app).get('/prospecting/expert?scope=office')).expect(200);
    expect(office.body.data.items.map((item: { id: string }) => item.id)).toEqual([
      nominated.id,
      reserve.id,
      colleagues.id,
    ]);
    expect(office.body.data.items[2].matches).toEqual([
      { userId: me.user.id, name: 'José Antônio da Silva', role: 'nominated', possibleHomonym: true },
      { userId: colleague.user.id, name: 'Ana Lima', role: 'nominated', possibleHomonym: true },
    ]);

    const theirs = await outsider.as(request(app).get('/prospecting/expert')).expect(200);
    expect(theirs.body.data.items.map((item: { id: string }) => item.id)).toEqual([outsiders.id]);
  });

  it('sem área pede o cadastro; quem não é perito em "mine" recebe lista vazia; scope inválido é 400', async () => {
    const expert = await seedSession(['admin'], undefined, undefined, { name: 'Bruna Costa' });
    await named(-1, [{ name: 'Bruna Costa' }]);
    const none = await expert.as(request(app).get('/prospecting/expert')).expect(200);
    expect(none.body.data).toEqual({ items: [], total: 0, needsArea: true });

    const assistant = await seedSession(['admin'], expert.tenant, undefined, { practice: 'technical_assistant' });
    // Without an area, the invitation comes first even for who is not an expert.
    const invite = await assistant.as(request(app).get('/prospecting/expert')).expect(200);
    expect(invite.body.data).toEqual({ items: [], total: 0, needsArea: true });
    await area(assistant);
    const empty = await assistant.as(request(app).get('/prospecting/expert')).expect(200);
    expect(empty.body.data).toEqual({ items: [], total: 0 });
    // The office's areas reach the expert's name.
    const office = await assistant.as(request(app).get('/prospecting/expert?scope=office')).expect(200);
    expect(office.body.data.total).toBe(1);

    const manager = await seedSession(['admin'], expert.tenant, undefined, { practice: 'none' });
    const always = await manager.as(request(app).get('/prospecting/expert')).expect(200);
    expect(always.body.data.total).toBe(1);

    await expert.as(request(app).get('/prospecting/expert?scope=all')).expect(400);
  });
});
