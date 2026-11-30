import {
  COURT_DIVISION_COLLATION,
  CourtDivision,
  CourtDivisionNote,
  CourtDivisionSuggestion,
  connect,
  disconnect,
  newObjectId,
} from '@ethica/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mergeCourtDivisions } from './2026-12-court-divisions-shared.js';

// Seeds the old shape (one division per office, old unique index) and runs the merge twice (Review Focus 5).
const raw = () => {
  const db = CourtDivision.db.db;
  if (!db) throw new Error('not connected');
  return {
    divisions: db.collection('court_divisions'),
    notes: db.collection('court_division_notes'),
    suggestions: db.collection('court_division_suggestions'),
  };
};

const snapshot = async () => {
  const { divisions, notes, suggestions } = raw();
  return {
    divisions: await divisions.find().sort({ _id: 1 }).toArray(),
    notes: await notes.find().sort({ _id: 1 }).toArray(),
    suggestions: await suggestions.find().sort({ _id: 1 }).toArray(),
    indexes: (await divisions.indexes()).map((index) => index.key),
  };
};

describe('2026-12-court-divisions-shared', () => {
  const [a, b, c] = [newObjectId(), newObjectId(), newObjectId()];
  const [first, second] = [newObjectId(), newObjectId()];
  const day = (n: number) => new Date(Date.UTC(2026, 0, n));
  const base = { courtType: 'labor', state: 'SP', updatedAt: day(1) };

  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await Promise.all([CourtDivision.init(), CourtDivisionNote.init(), CourtDivisionSuggestion.init()]);
    const { divisions, notes, suggestions } = raw();
    await Promise.all([divisions.deleteMany({}), notes.deleteMany({}), suggestions.deleteMany({})]);
    await divisions.dropIndexes();
    await divisions.createIndex(
      { Tenant: 1, state: 1, city: 1, name: 1 },
      { unique: true, collation: COURT_DIVISION_COLLATION },
    );
    await divisions.insertMany([
      // Same division for three offices, spelled differently; phones and courtType in conflict.
      {
        ...base,
        _id: first,
        Tenant: a,
        name: '1ª Vara do Trabalho',
        city: 'São Paulo',
        phones: '(11) 1111-1111',
        notes: 'Nota de A',
        createdAt: day(1),
      },
      {
        ...base,
        courtType: 'civil',
        Tenant: b,
        name: '1ª VARA DO TRABALHO',
        city: 'sao paulo',
        phones: '(11) 2222-2222',
        email: 'vt1@trt2.jus.br',
        notes: 'Nota de B',
        createdAt: day(2),
      },
      {
        ...base,
        Tenant: c,
        name: '1ª vara do trabalho',
        city: 'Sao Paulo',
        phones: '(11) 2222-2222',
        createdAt: day(3),
      },
      // Only one office, city outside the IBGE base.
      {
        ...base,
        _id: second,
        Tenant: c,
        name: '2ª Vara',
        city: 'Cidade Inventada',
        notes: '  Nota de C  ',
        createdAt: day(4),
      },
    ]);
    // Notes saved by the new API before the merge: A's lacks the legacy text, C's already has it.
    await notes.insertMany([
      { Tenant: a, CourtDivision: first, text: 'Nota nova de A', createdAt: day(5), updatedAt: day(5) },
      { Tenant: c, CourtDivision: second, text: 'Nota de C', createdAt: day(5), updatedAt: day(5) },
    ]);
  });

  afterAll(async () => {
    const { divisions, notes, suggestions } = raw();
    await Promise.all([divisions.deleteMany({}), notes.deleteMany({}), suggestions.deleteMany({})]);
    await CourtDivision.syncIndexes();
    await disconnect();
  });

  it('dry-run writes nothing and reports the plan', async () => {
    const before = await snapshot();
    const summary = await mergeCourtDivisions(false);
    expect(await snapshot()).toEqual(before);
    expect(summary).toMatchObject({
      divisionsBefore: 4,
      divisionsAfter: 2,
      groupsMerged: 1,
      conflicts: { phones: 1 },
      suggestions: 2,
      notesMoved: 1,
      notesAppended: 1,
      legacyFields: 4,
      oldIndex: true,
      withoutIbge: ['2ª Vara — Cidade Inventada/SP'],
      courtTypeConflicts: ['1ª Vara do Trabalho — São Paulo/SP: labor, civil (fica labor)'],
    });
  });

  it('apply refuses while groups disagree on courtType, unless they are accepted', async () => {
    const before = await snapshot();
    await expect(mergeCourtDivisions(true)).rejects.toThrow(
      /--accept-court-type-conflicts[\s\S]*1ª Vara do Trabalho — São Paulo\/SP: labor, civil \(fica labor\)/,
    );
    expect(await snapshot()).toEqual(before);
  });

  it('apply merges into one shared division, then a second run changes nothing', async () => {
    await mergeCourtDivisions(true, true);
    const { divisions, notes, suggestions } = raw();

    const merged = await divisions.findOne({ createdAt: day(1) });
    expect(merged).toMatchObject({
      courtType: 'labor',
      name: '1ª Vara do Trabalho',
      city: 'São Paulo',
      // B and C confirmed the same phone: 2 votes against 1.
      phones: '(11) 2222-2222',
      email: 'vt1@trt2.jus.br',
      ibgeCode: 3550308,
      djenOrgIds: [],
    });
    expect(merged).not.toHaveProperty('Tenant');
    expect(merged).not.toHaveProperty('notes');
    expect(await divisions.countDocuments()).toBe(2);
    expect(await divisions.findOne({ name: '2ª Vara' })).not.toHaveProperty('ibgeCode');

    const phones = await suggestions.find({ CourtDivision: merged?._id, field: 'phones' }).sort({ score: 1 }).toArray();
    expect(phones.map(({ value, score, votes }) => ({ value, score, voters: votes.length }))).toEqual([
      { value: '(11) 1111-1111', score: 1, voters: 1 },
      { value: '(11) 2222-2222', score: 2, voters: 2 },
    ]);
    expect(await suggestions.countDocuments()).toBe(2);

    const texts = (await notes.find().toArray()).map(({ Tenant, text }) => [Tenant.toString(), text]);
    expect(texts).toEqual(
      expect.arrayContaining([
        [a.toString(), 'Nota nova de A\n\nNota de A'],
        [b.toString(), 'Nota de B'],
        [c.toString(), 'Nota de C'],
      ]),
    );
    expect(texts).toHaveLength(3);

    const keys = (await divisions.indexes()).map((index) => index.key);
    expect(keys).toContainEqual({ state: 1, city: 1, name: 1 });
    expect(keys).not.toContainEqual({ Tenant: 1, state: 1, city: 1, name: 1 });

    const afterFirst = await snapshot();
    const again = await mergeCourtDivisions(true, true);
    expect(again.changes).toBe(0);
    expect(await snapshot()).toEqual(afterFirst);
  });
});
