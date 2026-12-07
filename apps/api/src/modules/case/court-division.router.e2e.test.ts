import crypto from 'node:crypto';
import type { Role } from '@fielddesk/contracts';
import type { TenantDocument } from '@fielddesk/db';
import {
  CourtDivision,
  CourtDivisionNote,
  CourtDivisionSuggestion,
  connect,
  disconnect,
  hashToken,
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

let counter = 0;
const seedSession = async (role: Role[], tenantId?: TenantDocument['_id']) => {
  counter += 1;
  const tenant =
    tenantId ??
    (
      await Tenant.create({
        name: `Escritório ${counter}`,
        document: `5555555500${String(counter).padStart(4, '0')}`,
        status: 'active',
      })
    )._id;
  const user = await User.create({
    practice: 'court_expert',
    name: `Perito ${counter}`,
    email: `vara-${counter}@x.com`,
    Tenant: tenant,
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

const DIVISION = {
  courtType: 'labor',
  name: '1ª Vara do Trabalho de São Paulo',
  court: 'TRT2',
  state: 'SP',
  city: 'São Paulo',
  phones: '(11) 3000-0000',
  email: 'vt01sp@trt2.jus.br',
  virtualDesk: 'https://trt2.jus.br/balcao',
};

describe('contatos das varas (VAR-01, VAR-02, AD-151)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await Promise.all([
      CourtDivision.createIndexes(),
      CourtDivisionNote.createIndexes(),
      CourtDivisionSuggestion.createIndexes(),
    ]);
  });
  afterEach(async () => {
    await Promise.all([
      CourtDivision.deleteMany({}),
      CourtDivisionNote.deleteMany({}),
      CourtDivisionSuggestion.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
      Tenant.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('admin cadastra, filtra por estado e cidade sem acento, edita, apaga; repetida é 409; operador só vê', async () => {
    const admin = await seedSession(['admin']);
    const operator = await seedSession(['operator'], admin.tenant);
    const created = await admin.as(request(app).post('/court-divisions')).send(DIVISION);
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    await admin
      .as(request(app).post('/court-divisions'))
      .send({ ...DIVISION, courtType: 'civil', name: '2ª Vara Cível', court: '' })
      .expect(201);
    await admin
      .as(request(app).post('/court-divisions'))
      .send({ ...DIVISION, state: 'RJ', city: 'Rio de Janeiro' })
      .expect(201);

    const duplicated = await admin
      .as(request(app).post('/court-divisions'))
      .send({ ...DIVISION, name: '1ª VARA DO TRABALHO DE SAO PAULO', city: 'sao paulo' });
    expect(duplicated.status).toBe(409);
    expect(duplicated.body.message).toBe('already_exists');

    const sp = await operator.as(request(app).get('/court-divisions?state=SP&city=sao%20paulo'));
    expect(sp.body.data.map((item: { name: string }) => item.name)).toEqual([
      '1ª Vara do Trabalho de São Paulo',
      '2ª Vara Cível',
    ]);
    const labor = await operator.as(request(app).get('/court-divisions?state=SP&courtType=labor'));
    expect(labor.body.data).toHaveLength(1);
    expect((await operator.as(request(app).get('/court-divisions/cities?state=SP'))).body.data).toEqual(['São Paulo']);

    await operator
      .as(request(app).post('/court-divisions'))
      .send({ ...DIVISION, name: 'Outra' })
      .expect(403);
    await operator
      .as(request(app).patch(`/court-divisions/${id}`))
      .send({ phones: '1' })
      .expect(403);

    const edited = await admin
      .as(request(app).patch(`/court-divisions/${id}`))
      .send({ phones: '(11) 3111-1111', email: '' });
    expect(edited.body.data.phones).toBe('(11) 3111-1111');
    expect(edited.body.data).not.toHaveProperty('email');
  });

  it('vara criada por um escritório aparece para outro', async () => {
    const a = await seedSession(['admin']);
    const b = await seedSession(['admin']);
    const created = await a.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    const listed = await b.as(request(app).get('/court-divisions?state=SP'));
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.data[0].id).toBe(created.body.data.id);
    expect((await b.as(request(app).get('/court-divisions/cities?state=SP'))).body.data).toEqual(['São Paulo']);
  });

  it('a mesma vara de novo devolve 409', async () => {
    const a = await seedSession(['admin']);
    const b = await seedSession(['admin']);
    await a.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    const again = await b.as(request(app).post('/court-divisions')).send(DIVISION);
    expect(again.status).toBe(409);
    expect(again.body.message).toBe('already_exists');
  });

  it('nota é só do escritório', async () => {
    const a = await seedSession(['admin']);
    const b = await seedSession(['admin']);
    const created = await a.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    const id = created.body.data.id;
    await a
      .as(request(app).put(`/court-divisions/${id}/note`))
      .send({ text: 'balcão às 13h' })
      .expect(204);
    expect((await a.as(request(app).get('/court-divisions?state=SP'))).body.data[0].note).toBe('balcão às 13h');
    expect((await b.as(request(app).get('/court-divisions?state=SP'))).body.data[0]).not.toHaveProperty('note');
    await a
      .as(request(app).put(`/court-divisions/${id}/note`))
      .send({ text: '' })
      .expect(204);
    expect((await a.as(request(app).get('/court-divisions?state=SP'))).body.data[0]).not.toHaveProperty('note');
  });

  it('abre a vara pelo id com a nota do escritório; inexistente é 404', async () => {
    const a = await seedSession(['admin']);
    const created = await a.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    const id = created.body.data.id;
    await a
      .as(request(app).put(`/court-divisions/${id}/note`))
      .send({ text: 'balcão às 13h' })
      .expect(204);
    const { body } = await a.as(request(app).get(`/court-divisions/${id}`)).expect(200);
    expect(body.data).toMatchObject({ id, name: DIVISION.name, note: 'balcão às 13h' });
    await a.as(request(app).get('/court-divisions/64b000000000000000000000')).expect(404);
  });

  it('nota de vara inexistente devolve 404', async () => {
    const a = await seedSession(['admin']);
    await a.as(request(app).put('/court-divisions/64b000000000000000000000/note')).send({ text: 'x' }).expect(404);
  });

  it('grava o município do IBGE', async () => {
    const admin = await seedSession(['admin']);
    const created = await admin.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    expect(created.body.data.ibgeCode).toBe(3550308);
    expect(created.body.data.location.lat).toBeTypeOf('number');
    expect(created.body.data.location.lng).toBeTypeOf('number');
    const unknown = await admin
      .as(request(app).post('/court-divisions'))
      .send({ ...DIVISION, name: 'Outra', city: 'Cidade Inexistente' })
      .expect(201);
    expect(unknown.body.data).not.toHaveProperty('ibgeCode');
    expect(unknown.body.data).not.toHaveProperty('location');
    const moved = await admin
      .as(request(app).patch(`/court-divisions/${created.body.data.id}`))
      .send({ city: 'Campinas' });
    expect(moved.body.data.ibgeCode).toBe(3509502);
  });

  it('não exclui vara', async () => {
    const admin = await seedSession(['admin']);
    const created = await admin.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    await admin.as(request(app).delete(`/court-divisions/${created.body.data.id}`)).expect(404);
  });

  it('planilha: cria, ignora a já cadastrada e recusa a linha inválida com a coluna', async () => {
    const admin = await seedSession(['admin']);
    await admin.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    const csv = [
      'justica;vara;tribunal;uf;cidade;telefones;email',
      'trabalho;1ª Vara do Trabalho de São Paulo;TRT2;SP;São Paulo;;',
      'cível;3ª Vara Cível;TJSP;sp;Campinas;(19) 3000-0000;',
      'trabalho;Vara sem UF;TRT2;XX;Santos;;',
    ].join('\n');
    const result = await admin
      .as(request(app).post('/court-divisions/import'))
      .set('Content-Type', 'text/csv')
      .send(csv);
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual({
      created: 1,
      skipped: [{ line: 2, name: '1ª Vara do Trabalho de São Paulo' }],
      rejected: [{ line: 4, column: 'uf', reason: 'invalid_data' }],
    });
    const header = await admin
      .as(request(app).post('/court-divisions/import'))
      .set('Content-Type', 'text/csv')
      .send('vara;cidade\nX;Y');
    expect(header.status).toBe(400);
    expect(header.body.message).toBe('csv_invalid_header');
  });

  it('CSV: observacoes vira a nota de quem importou', async () => {
    const a = await seedSession(['admin']);
    const b = await seedSession(['admin']);
    const csv = [
      'justica;vara;uf;cidade;observacoes',
      'trabalho;1ª Vara do Trabalho de Santos;SP;Santos;fecha às 17h',
    ].join('\n');
    await a.as(request(app).post('/court-divisions/import')).set('Content-Type', 'text/csv').send(csv).expect(200);
    expect((await a.as(request(app).get('/court-divisions?state=SP'))).body.data[0].note).toBe('fecha às 17h');
    expect((await b.as(request(app).get('/court-divisions?state=SP'))).body.data[0]).not.toHaveProperty('note');
  });

  it('CSV: observacoes de vara já cadastrada vira a nota de quem importou, sem trocar a que ele já tem', async () => {
    const a = await seedSession(['admin']);
    const b = await seedSession(['admin']);
    const created = await a.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
    await a
      .as(request(app).put(`/court-divisions/${created.body.data.id}/note`))
      .send({ text: 'nota de A' })
      .expect(204);
    const csv = (note: string) =>
      ['justica;vara;uf;cidade;observacoes', `trabalho;1ª VARA DO TRABALHO DE SAO PAULO;SP;sao paulo;${note}`].join(
        '\n',
      );
    for (const [who, note] of [
      [a, 'outra de A'],
      [b, 'nota de B'],
    ] as const) {
      const result = await who
        .as(request(app).post('/court-divisions/import'))
        .set('Content-Type', 'text/csv')
        .send(csv(note));
      expect(result.body.data.skipped).toEqual([{ line: 2, name: '1ª VARA DO TRABALHO DE SAO PAULO' }]);
    }
    expect((await a.as(request(app).get('/court-divisions?state=SP'))).body.data[0].note).toBe('nota de A');
    expect((await b.as(request(app).get('/court-divisions?state=SP'))).body.data[0].note).toBe('nota de B');
  });
  describe('sugestões com votos (AD-321)', () => {
    const setup = async () => {
      const a = await seedSession(['admin']);
      const b = await seedSession(['admin']);
      const c = await seedSession(['admin']);
      const created = await a.as(request(app).post('/court-divisions')).send(DIVISION).expect(201);
      return { a, b, c, id: created.body.data.id as string };
    };
    type Suggestion = { id: string; field: string; value: string; score: number; votes: number; myVote?: boolean };
    const suggestionsOf = async (who: Awaited<ReturnType<typeof seedSession>>, id: string): Promise<Suggestion[]> =>
      (await who.as(request(app).get(`/court-divisions/${id}/suggestions`)).expect(200)).body.data;

    it('sugestão vale na hora', async () => {
      const { a, b, id } = await setup();
      await a
        .as(request(app).put(`/court-divisions/${id}/note`))
        .send({ text: 'nota de A' })
        .expect(204);
      const suggested = await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 4000-0000', name: DIVISION.name });
      expect(suggested.status).toBe(200);
      expect(suggested.body.data.phones).toBe('(11) 4000-0000');
      expect(suggested.body.data.note).toBe('nota de A');
      expect((await b.as(request(app).get('/court-divisions?state=SP'))).body.data[0].phones).toBe('(11) 4000-0000');
      const listed = await suggestionsOf(b, id);
      // The unchanged name is not a suggestion; the old phone enters as system value.
      expect(listed.map(({ field, value, score, votes }) => ({ field, value, score, votes }))).toEqual([
        { field: 'phones', value: '(11) 4000-0000', score: 1, votes: 1 },
        { field: 'phones', value: '(11) 3000-0000', score: 0, votes: 0 },
      ]);
      expect(listed[0]).not.toHaveProperty('myVote');
      expect((await suggestionsOf(a, id))[0].myVote).toBe(true);
    });

    it('votos errados devolvem o valor anterior', async () => {
      const { a, b, c, id } = await setup();
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 4000-0000', address: 'Rua Nova, 1' })
        .expect(200);
      const listed = await suggestionsOf(b, id);
      const phone = listed.find((item) => item.value === '(11) 4000-0000') as Suggestion;
      const address = listed.find((item) => item.value === 'Rua Nova, 1') as Suggestion;
      const tie = await b
        .as(request(app).put(`/court-divisions/${id}/suggestions/${phone.id}/vote`))
        .send({ correct: false });
      expect(tie.status).toBe(200);
      expect(tie.body.data.phones).toBe('(11) 4000-0000');
      const back = await c
        .as(request(app).put(`/court-divisions/${id}/suggestions/${phone.id}/vote`))
        .send({ correct: false });
      expect(back.body.data.phones).toBe('(11) 3000-0000');
      // The division had no address: wrong votes take the field back to empty.
      for (const who of [b, c]) {
        await who
          .as(request(app).put(`/court-divisions/${id}/suggestions/${address.id}/vote`))
          .send({ correct: false })
          .expect(200);
      }
      const division = (await a.as(request(app).get('/court-divisions?state=SP'))).body.data[0];
      expect(division).not.toHaveProperty('address');
      expect(division.phones).toBe('(11) 3000-0000');
    });

    it('um voto por escritório', async () => {
      const { a, b, id } = await setup();
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 4000-0000' })
        .expect(200);
      const old = (await suggestionsOf(b, id)).find((item) => item.value === '(11) 3000-0000') as Suggestion;
      for (let i = 0; i < 2; i++) {
        await b
          .as(request(app).put(`/court-divisions/${id}/suggestions/${old.id}/vote`))
          .send({ correct: true })
          .expect(200);
      }
      const after = (await suggestionsOf(b, id)).find((item) => item.id === old.id) as Suggestion;
      expect(after).toMatchObject({ votes: 1, score: 1, myVote: true });
      // A going back to the old value votes on that suggestion instead of adding a new one.
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 3000-0000' })
        .expect(200);
      expect(await suggestionsOf(b, id)).toHaveLength(2);
    });

    it('voto correto pela lista tira o voto do outro valor do mesmo campo', async () => {
      const { a, id } = await setup();
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 4000-0000' })
        .expect(200);
      const old = (await suggestionsOf(a, id)).find((item) => item.value === '(11) 3000-0000') as Suggestion;
      const back = await a
        .as(request(app).put(`/court-divisions/${id}/suggestions/${old.id}/vote`))
        .send({ correct: true });
      expect(back.status).toBe(200);
      expect(back.body.data.phones).toBe('(11) 3000-0000');
      const listed = await suggestionsOf(a, id);
      expect(listed.find((item) => item.value === '(11) 4000-0000')).toMatchObject({ score: 0 });
      expect(listed.filter((item) => item.myVote === true)).toHaveLength(1);
      expect(listed.find((item) => item.myVote === true)?.value).toBe('(11) 3000-0000');
    });

    it('escritório que volta ao valor anterior tira o voto do que tinha sugerido', async () => {
      const { a, b, id } = await setup();
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 4000-0000' })
        .expect(200);
      const back = await a.as(request(app).patch(`/court-divisions/${id}`)).send({ phones: '(11) 3000-0000' });
      expect(back.body.data.phones).toBe('(11) 3000-0000');
      const scores = (await suggestionsOf(b, id)).map(({ value, score }) => ({ value, score }));
      expect(scores).toEqual([
        { value: '(11) 3000-0000', score: 1 },
        { value: '(11) 4000-0000', score: 0 },
      ]);
    });

    it('nome sugerido de novo com outra grafia é a mesma sugestão', async () => {
      const { a, b, c, id } = await setup();
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ name: 'Vara Única de São Paulo' })
        .expect(200);
      await b
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ name: 'Vara Velha' })
        .expect(200);
      const merged = await c.as(request(app).patch(`/court-divisions/${id}`)).send({ name: 'VARA UNICA DE SAO PAULO' });
      expect(merged.body.data.name).toBe('Vara Única de São Paulo');
      const names = (await suggestionsOf(c, id)).filter((item) => item.field === 'name');
      expect(names).toHaveLength(3);
      expect(names[0]).toMatchObject({ value: 'Vara Única de São Paulo', score: 2, myVote: true });
    });

    it('vota só em sugestão da própria vara; estado e esfera não são sugeríveis', async () => {
      const { a, id } = await setup();
      await a
        .as(request(app).put(`/court-divisions/${id}/suggestions/64b000000000000000000000/vote`))
        .send({ correct: true })
        .expect(404);
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ state: 'RJ' })
        .expect(400);
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ courtType: 'civil' })
        .expect(400);
      await a.as(request(app).get('/court-divisions/64b000000000000000000000/suggestions')).expect(404);
    });

    it('cidade que duplica outra vara devolve 409', async () => {
      const { a, id } = await setup();
      await a
        .as(request(app).post('/court-divisions'))
        .send({ ...DIVISION, city: 'Campinas' })
        .expect(201);
      const moved = await a.as(request(app).patch(`/court-divisions/${id}`)).send({ city: 'campinas' });
      expect(moved.status).toBe(409);
      expect(moved.body.message).toBe('already_exists');
      expect(await suggestionsOf(a, id)).toEqual([]);
      const division = await CourtDivision.findById(id).lean();
      expect(division?.city).toBe('São Paulo');
    });

    it('cidade fora do IBGE tira o município', async () => {
      const { a, id } = await setup();
      const moved = await a.as(request(app).patch(`/court-divisions/${id}`)).send({ city: 'Cidade Inexistente' });
      expect(moved.status).toBe(200);
      expect(moved.body.data.city).toBe('Cidade Inexistente');
      expect(moved.body.data).not.toHaveProperty('ibgeCode');
      expect(moved.body.data).not.toHaveProperty('location');
    });

    it('operador vê as sugestões e não vota', async () => {
      const { a, id } = await setup();
      const operator = await seedSession(['operator'], a.tenant);
      await a
        .as(request(app).patch(`/court-divisions/${id}`))
        .send({ phones: '(11) 4000-0000' })
        .expect(200);
      const [first] = await suggestionsOf(operator, id);
      await operator
        .as(request(app).put(`/court-divisions/${id}/suggestions/${first?.id}/vote`))
        .send({ correct: true })
        .expect(403);
    });
  });
});
