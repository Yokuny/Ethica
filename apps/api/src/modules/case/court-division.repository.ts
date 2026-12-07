import type { BrazilianState, CourtDivisionSuggestionField } from '@fielddesk/contracts';
import type { CourtDivisionDocument } from '@fielddesk/db';
import {
  COURT_DIVISION_COLLATION,
  CourtDivision,
  CourtDivisionNote,
  CourtDivisionSuggestion,
  findMunicipality,
  tenantScoped,
} from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type {
  CourtDivisionRecord,
  CourtDivisionSuggestionItem,
  CreateCourtDivision,
  DivisionArea,
  DivisionPlace,
  DjenOrgan,
  ListCourtDivisionsQuery,
} from './court-division.schema.js';
import { scoreOf } from './court-division.suggestion.js';

const LIST_MAX = 500;

const toRecord = (doc: CourtDivisionDocument, note?: string): CourtDivisionRecord => ({
  id: doc._id.toString(),
  courtType: doc.courtType,
  name: doc.name,
  court: doc.court,
  state: doc.state,
  city: doc.city,
  address: doc.address,
  phones: doc.phones,
  email: doc.email,
  virtualDesk: doc.virtualDesk,
  ibgeCode: doc.ibgeCode,
  location: doc.location,
  note,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

// IBGE municipality of the division; a city the IBGE list does not know stays without it.
const municipalityFields = (state: BrazilianState, city: string) => {
  const municipality = findMunicipality(state, city);
  return municipality
    ? { ibgeCode: municipality.ibgeCode, location: { lat: municipality.lat, lng: municipality.lng } }
    : {};
};

// Notes of the reading office for the given divisions, in one query.
const notesOf = async (tenantId: string, ids: string[]): Promise<Map<string, string>> => {
  const notes = await CourtDivisionNote.find(tenantScoped({ Tenant: tenantId, CourtDivision: { $in: ids } })).lean();
  return new Map(notes.map((note) => [note.CourtDivision.toString(), note.text]));
};

export const create = async (data: CreateCourtDivision): Promise<CourtDivisionRecord> =>
  withDbTiming('courtDivision.create', async () =>
    toRecord(await CourtDivision.create({ ...data, ...municipalityFields(data.state, data.city) })),
  );

// City compared without case and accents ("sao paulo" finds "São Paulo").
export const list = async (tenantId: string, query: ListCourtDivisionsQuery): Promise<CourtDivisionRecord[]> =>
  withDbTiming('courtDivision.list', async () => {
    const docs = await CourtDivision.find({
      ...(query.state ? { state: { $in: query.state } } : {}),
      ...(query.city ? { city: { $in: query.city } } : {}),
      ...(query.courtType ? { courtType: { $in: query.courtType } } : {}),
    })
      .collation(COURT_DIVISION_COLLATION)
      .sort({ state: 1, city: 1, name: 1 })
      .limit(LIST_MAX)
      .lean();
    const notes = await notesOf(
      tenantId,
      docs.map((doc) => doc._id.toString()),
    );
    return docs.map((doc) => toRecord(doc, notes.get(doc._id.toString())));
  });

export const cities = async (states: string[]): Promise<string[]> =>
  withDbTiming('courtDivision.cities', async () => {
    const result = await CourtDivision.aggregate<{ _id: string }>(
      [{ $match: { state: { $in: states } } }, { $group: { _id: '$city' } }, { $sort: { _id: 1 } }],
      { collation: COURT_DIVISION_COLLATION },
    );
    return result.map((item) => item._id);
  });

export const findById = async (tenantId: string, id: string): Promise<CourtDivisionRecord | null> =>
  withDbTiming('courtDivision.findById', async () => {
    const doc = await CourtDivision.findById(id).lean();
    return doc ? toRecord(doc, (await notesOf(tenantId, [id])).get(id)) : null;
  });

// Another division with the same state, city and name (case and accents ignored).
export const isTaken = async (id: string, state: BrazilianState, city: string, name: string): Promise<boolean> =>
  withDbTiming('courtDivision.isTaken', async () => {
    const other = await CourtDivision.findOne({ _id: { $ne: id }, state, city, name })
      .collation(COURT_DIVISION_COLLATION)
      .select('_id')
      .lean();
    return other !== null;
  });

// Writes the winning value of each field; an empty one is removed. A new city recomputes the IBGE municipality.
export const setFields = async (
  id: string,
  state: BrazilianState,
  values: Partial<Record<CourtDivisionSuggestionField, string>>,
): Promise<CourtDivisionRecord | null> =>
  withDbTiming('courtDivision.setFields', async () => {
    const entries = Object.entries(values);
    const $set: Record<string, unknown> = Object.fromEntries(entries.filter(([, value]) => value));
    const $unset: Record<string, 1> = Object.fromEntries(entries.filter(([, value]) => !value).map(([f]) => [f, 1]));
    if (values.city) {
      const place = municipalityFields(state, values.city);
      if ('ibgeCode' in place) Object.assign($set, place);
      else Object.assign($unset, { ibgeCode: 1, location: 1 });
    }
    const doc = await CourtDivision.findOneAndUpdate(
      { _id: id },
      { $set, ...(Object.keys($unset).length ? { $unset } : {}) },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

export const findSuggestions = async (id: string): Promise<CourtDivisionSuggestionItem[]> =>
  withDbTiming('courtDivision.findSuggestions', async () => {
    const docs = await CourtDivisionSuggestion.find({ CourtDivision: id })
      .sort({ field: 1, score: -1, createdAt: -1 })
      .lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      field: doc.field,
      value: doc.value,
      Tenant: doc.Tenant?.toString(),
      votes: doc.votes.map((vote) => ({ Tenant: vote.Tenant.toString(), correct: vote.correct })),
      createdAt: doc.createdAt,
    }));
  });

// New suggestions are inserted; saved ones get their votes and score.
export const saveSuggestions = async (id: string, items: CourtDivisionSuggestionItem[]): Promise<void> =>
  withDbTiming('courtDivision.saveSuggestions', async () => {
    if (!items.length) return;
    await CourtDivisionSuggestion.bulkWrite(
      items.map(({ id: suggestionId, votes, ...item }) =>
        suggestionId
          ? { updateOne: { filter: { _id: suggestionId }, update: { $set: { votes, score: scoreOf(votes) } } } }
          : { insertOne: { document: { ...item, CourtDivision: id, votes, score: scoreOf(votes) } } },
      ),
      { ordered: true },
    );
  });

// Division with this state, city and name (case and accents ignored).
export const findIdByKey = async (state: BrazilianState, city: string, name: string): Promise<string | null> =>
  withDbTiming('courtDivision.findIdByKey', async () => {
    const doc = await CourtDivision.findOne({ state, city, name })
      .collation(COURT_DIVISION_COLLATION)
      .select('_id')
      .lean();
    return doc ? doc._id.toString() : null;
  });

export const exists = async (id: string): Promise<boolean> =>
  withDbTiming('courtDivision.exists', async () => (await CourtDivision.exists({ _id: id })) !== null);

// Empty text removes the office's note.
export const saveNote = async (tenantId: string, id: string, text: string): Promise<void> =>
  withDbTiming('courtDivision.saveNote', async () => {
    const filter = tenantScoped({ Tenant: tenantId, CourtDivision: id });
    if (!text) await CourtDivisionNote.deleteOne(filter);
    else await CourtDivisionNote.updateOne(filter, { $set: { text } }, { upsert: true });
  });

// Saves the office's note only where it has none.
export const addNote = async (tenantId: string, id: string, text: string): Promise<void> =>
  withDbTiming('courtDivision.addNote', async () => {
    await CourtDivisionNote.updateOne(
      tenantScoped({ Tenant: tenantId, CourtDivision: id }),
      { $setOnInsert: { text } },
      { upsert: true },
    );
  });

const inArea = ({ ibgeCodes, states }: DivisionArea) => ({
  $or: [{ ibgeCode: { $in: ibgeCodes } }, { state: { $in: states } }],
});

export const countInArea = async (area: DivisionArea): Promise<number> =>
  withDbTiming('courtDivision.countInArea', () => CourtDivision.countDocuments(inArea(area)));

export const listInArea = async (area: DivisionArea): Promise<DivisionPlace[]> =>
  withDbTiming('courtDivision.listInArea', async () => {
    const docs = await CourtDivision.find(inArea(area)).select('name state city ibgeCode location').lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      name: doc.name,
      state: doc.state,
      city: doc.city,
      ...(doc.ibgeCode !== undefined ? { ibgeCode: doc.ibgeCode } : {}),
      ...(doc.location ? { location: { lat: doc.location.lat, lng: doc.location.lng } } : {}),
    }));
  });

// The IBGE municipalities of the state that have a division (the cities with a district).
export const districtMunicipalities = async (state: BrazilianState): Promise<number[]> =>
  withDbTiming('courtDivision.districtMunicipalities', () =>
    CourtDivision.distinct('ibgeCode', { state, ibgeCode: { $exists: true } }),
  );

// Name and place of these divisions, for a list of publications.
export const listByIds = async (ids: string[]): Promise<Pick<DivisionPlace, 'id' | 'name' | 'state' | 'city'>[]> =>
  withDbTiming('courtDivision.listByIds', async () => {
    if (!ids.length) return [];
    const docs = await CourtDivision.find({ _id: { $in: ids } })
      .select('name state city')
      .lean();
    return docs.map((doc) => ({ id: doc._id.toString(), name: doc.name, state: doc.state, city: doc.city }));
  });

export const findIdByDjenOrg = async (orgId: number): Promise<string | null> =>
  withDbTiming('courtDivision.findIdByDjenOrg', async () => {
    const doc = await CourtDivision.findOne({ djenOrgIds: orgId }).select('_id').lean();
    return doc ? doc._id.toString() : null;
  });

// Division with this state, city and name (case and accents ignored), with its court to compare.
export const findCourtByKey = async (
  state: BrazilianState,
  city: string,
  name: string,
): Promise<Pick<CourtDivisionRecord, 'id' | 'court' | 'courtType'> | null> =>
  withDbTiming('courtDivision.findCourtByKey', async () => {
    const doc = await CourtDivision.findOne({ state, city, name })
      .collation(COURT_DIVISION_COLLATION)
      .select('_id court courtType')
      .lean();
    return doc ? { id: doc._id.toString(), court: doc.court, courtType: doc.courtType } : null;
  });

export const addDjenOrg = async (id: string, orgId: number): Promise<void> =>
  withDbTiming('courtDivision.addDjenOrg', async () => {
    await CourtDivision.updateOne({ _id: id }, { $addToSet: { djenOrgIds: orgId } });
  });

export const createFromDjen = async (
  organ: Omit<DjenOrgan, 'orgName'> & Pick<CourtDivisionRecord, 'name' | 'courtType'>,
): Promise<string> =>
  withDbTiming('courtDivision.createFromDjen', async () => {
    const { orgId, ...data } = organ;
    return (await CourtDivision.create({ ...data, djenOrgIds: [orgId] }))._id.toString();
  });
