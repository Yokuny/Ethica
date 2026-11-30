import type { BrazilianState } from '@ethica/contracts';
import type { CourtDivisionDocument } from '@ethica/db';
import { COURT_DIVISION_COLLATION, CourtDivision, CourtDivisionNote, findMunicipality, tenantScoped } from '@ethica/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type {
  CourtDivisionRecord,
  CreateCourtDivision,
  ListCourtDivisionsQuery,
  UpdateCourtDivision,
} from './court-division.schema.js';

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

// Only the given fields; an emptied optional field is removed. A new state or city recomputes the IBGE municipality.
export const update = async (id: string, data: UpdateCourtDivision): Promise<CourtDivisionRecord | null> =>
  withDbTiming('courtDivision.update', async () => {
    const current = await CourtDivision.findById(id).lean();
    if (!current) return null;
    const $set: Record<string, unknown> = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
    const $unset: Record<string, 1> = Object.fromEntries(
      Object.entries(data)
        .filter(([, value]) => value === undefined)
        .map(([field]) => [field, 1]),
    );
    if (data.state || data.city) {
      const place = municipalityFields(data.state ?? current.state, data.city ?? current.city);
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

export const exists = async (id: string): Promise<boolean> =>
  withDbTiming('courtDivision.exists', async () => (await CourtDivision.exists({ _id: id })) !== null);

// Empty text removes the office's note.
export const saveNote = async (tenantId: string, id: string, text: string): Promise<void> =>
  withDbTiming('courtDivision.saveNote', async () => {
    const filter = tenantScoped({ Tenant: tenantId, CourtDivision: id });
    if (!text) await CourtDivisionNote.deleteOne(filter);
    else await CourtDivisionNote.updateOne(filter, { $set: { text } }, { upsert: true });
  });
