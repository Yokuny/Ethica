import {
  type ApiMessageKey,
  type BrazilianState,
  COURT_DIVISION_CSV_REQUIRED,
  COURT_DIVISION_SUGGESTION_FIELDS,
  COURT_TYPE_CSV,
  type CourtDivisionCsvColumn,
  type CourtDivisionSuggestionField,
  CSV_IMPORT_MAX_ROWS,
  courtDivisionName,
  courtDivisionNoteSchema,
  createCourtDivisionSchema,
} from '@fielddesk/contracts';
import { courtTypeOf } from '@fielddesk/djen';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as courtDivisionRepository from './court-division.repository.js';
import type {
  CourtDivisionImportResult,
  CourtDivisionRecord,
  CourtDivisionSuggestionItem,
  CourtDivisionSuggestionRecord,
  CreateCourtDivision,
  DivisionArea,
  DjenOrgan,
  ListCourtDivisionsQuery,
  UpdateCourtDivision,
} from './court-division.schema.js';
import { castVote, pickWinner, sameValue, scoreOf } from './court-division.suggestion.js';
import { parseCsv } from './import.service.js';

const isDuplicateKey = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 11000;

// The same division in the same city (case and accents ignored) is registered once for all offices (AD-321).
export const createCourtDivision = async (data: CreateCourtDivision): Promise<CourtDivisionRecord> => {
  try {
    return await courtDivisionRepository.create(data);
  } catch (e) {
    if (isDuplicateKey(e)) throw new CustomError('already_exists', 409);
    throw e;
  }
};

export const listCourtDivisions = (tenantId: string, query: ListCourtDivisionsQuery) =>
  courtDivisionRepository.list(tenantId, query);

export const listCities = (states: string[]) => courtDivisionRepository.cities(states);

export const countInArea = (area: DivisionArea) => courtDivisionRepository.countInArea(area);

export const listInArea = (area: DivisionArea) => courtDivisionRepository.listInArea(area);

export const districtMunicipalities = (state: BrazilianState) => courtDivisionRepository.districtMunicipalities(state);

export const listByIds = (ids: string[]) => courtDivisionRepository.listByIds(ids);

export const findCourtDivision = (tenantId: string, id: string) => courtDivisionRepository.findById(tenantId, id);

// The division page, with the office's note; an unknown id is a 404.
export const getCourtDivision = async (tenantId: string, id: string) => {
  const division = await courtDivisionRepository.findById(tenantId, id);
  if (!division) throw new CustomError('not_found', 404);
  return division;
};

// The division of a DJEN organ, like the daily reading: the one already linked to the organ; else the one of the same
// name and city in the same court (or registered by hand without a court), which gets the organ; else a new one. The
// same name and city in another court is refused: the registry keeps one division per name and city.
export const linkDjenOrgan = async (organ: DjenOrgan): Promise<string> => {
  const linked = await courtDivisionRepository.findIdByDjenOrg(organ.orgId);
  if (linked) return linked;
  const name = courtDivisionName(organ.orgName);
  const courtType = courtTypeOf(organ.court);
  const same = await courtDivisionRepository.findCourtByKey(organ.state, organ.city, name);
  if (same && (same.court ? same.court !== organ.court : same.courtType !== courtType)) {
    throw new CustomError('already_exists', 409);
  }
  if (same) {
    await courtDivisionRepository.addDjenOrg(same.id, organ.orgId);
    return same.id;
  }
  const { court, orgId, state, city, ibgeCode, location } = organ;
  try {
    return await courtDivisionRepository.createFromDjen({
      court,
      orgId,
      state,
      city,
      ibgeCode,
      location,
      name,
      courtType,
    });
  } catch (e) {
    if (isDuplicateKey(e)) throw new CustomError('already_exists', 409);
    throw e;
  }
};

export const saveNote = async (tenantId: string, id: string, text: string): Promise<void> => {
  if (!(await courtDivisionRepository.exists(id))) throw new CustomError('not_found', 404);
  await courtDivisionRepository.saveNote(tenantId, id, text);
};

const findDivision = async (tenantId: string, id: string): Promise<CourtDivisionRecord> => {
  const division = await courtDivisionRepository.findById(tenantId, id);
  if (!division) throw new CustomError('not_found', 404);
  return division;
};

// Picks the winner of each touched field, refuses a name or city that repeats another division, then saves the
// suggestions and the winners. Nothing is written before the check (AD-321).
const applySuggestions = async (
  division: CourtDivisionRecord,
  suggestions: CourtDivisionSuggestionItem[],
  fields: CourtDivisionSuggestionField[],
): Promise<CourtDivisionRecord> => {
  const winners = Object.fromEntries(
    fields.map((field) => [
      field,
      pickWinner(
        suggestions
          .filter((item) => item.field === field)
          .map((item) => ({ value: item.value, score: scoreOf(item.votes), createdAt: item.createdAt })),
      ),
    ]),
  ) as Partial<Record<CourtDivisionSuggestionField, string>>;
  const name = winners.name ?? division.name;
  const city = winners.city ?? division.city;
  if (
    (name !== division.name || city !== division.city) &&
    (await courtDivisionRepository.isTaken(division.id, division.state, city, name))
  ) {
    throw new CustomError('already_exists', 409);
  }
  try {
    await courtDivisionRepository.saveSuggestions(
      division.id,
      suggestions.filter((item) => fields.includes(item.field)),
    );
    const updated = await courtDivisionRepository.setFields(division.id, division.state, winners);
    if (!updated) throw new CustomError('not_found', 404);
    return { ...updated, note: division.note };
  } catch (e) {
    if (isDuplicateKey(e)) throw new CustomError('already_exists', 409);
    throw e;
  }
};

// A change is a suggestion with the office's correct vote and applies at once. The first change of a field keeps the
// value that was there as a system suggestion, dated with the division, so wrong votes can bring it back. An office
// backs one value per field: its correct votes on the other values of the field are removed.
export const suggestCourtDivision = async (
  tenantId: string,
  id: string,
  data: UpdateCourtDivision,
): Promise<CourtDivisionRecord> => {
  const division = await findDivision(tenantId, id);
  const changes = COURT_DIVISION_SUGGESTION_FIELDS.filter((field) => field in data)
    .map((field) => ({ field, value: data[field] ?? '' }))
    .filter(({ field, value }) => !sameValue(value, division[field] ?? ''));
  if (!changes.length) return division;
  const suggestions = await courtDivisionRepository.findSuggestions(id);
  for (const { field, value } of changes) {
    if (!suggestions.some((item) => item.field === field)) {
      suggestions.push({ field, value: division[field] ?? '', votes: [], createdAt: division.createdAt });
    }
    for (const item of suggestions) {
      if (item.field === field && !sameValue(item.value, value))
        item.votes = item.votes.filter((vote) => vote.Tenant !== tenantId || !vote.correct);
    }
    const same = suggestions.find((item) => item.field === field && sameValue(item.value, value));
    if (same) same.votes = castVote(same.votes, tenantId, true);
    else
      suggestions.push({
        field,
        value,
        Tenant: tenantId,
        votes: [{ Tenant: tenantId, correct: true }],
        createdAt: new Date(),
      });
  }
  return applySuggestions(
    division,
    suggestions,
    changes.map(({ field }) => field),
  );
};

export const voteSuggestion = async (
  tenantId: string,
  id: string,
  suggestionId: string,
  correct: boolean,
): Promise<CourtDivisionRecord> => {
  const division = await findDivision(tenantId, id);
  const suggestions = await courtDivisionRepository.findSuggestions(id);
  const target = suggestions.find((item) => item.id === suggestionId);
  if (!target) throw new CustomError('not_found', 404);
  // An office backs one value per field: a correct vote replaces its correct vote on the other values.
  if (correct) {
    for (const item of suggestions) {
      if (item.field === target.field && item !== target)
        item.votes = item.votes.filter((vote) => vote.Tenant !== tenantId || !vote.correct);
    }
  }
  target.votes = castVote(target.votes, tenantId, correct);
  return applySuggestions(division, suggestions, [target.field]);
};

// Highest score first within each field; `myVote` is the reading office's.
export const listSuggestions = async (tenantId: string, id: string): Promise<CourtDivisionSuggestionRecord[]> => {
  if (!(await courtDivisionRepository.exists(id))) throw new CustomError('not_found', 404);
  return (await courtDivisionRepository.findSuggestions(id)).map((item) => ({
    id: item.id as string,
    field: item.field,
    value: item.value,
    score: scoreOf(item.votes),
    votes: item.votes.length,
    myVote: item.votes.find((vote) => vote.Tenant === tenantId)?.correct,
  }));
};

// Spreadsheet column of each field, to say where a rejected row is wrong.
const COLUMN_OF: Record<string, CourtDivisionCsvColumn> = {
  courtType: 'justica',
  name: 'vara',
  court: 'tribunal',
  state: 'uf',
  city: 'cidade',
  address: 'endereco',
  phones: 'telefones',
  email: 'email',
  virtualDesk: 'balcao_virtual',
  note: 'observacoes',
};

// VAR-02: same rules as the case spreadsheet (AD-118): `;` separator, report by line.
export const importCsv = async (tenantId: string, text: string): Promise<CourtDivisionImportResult> => {
  const [header, ...records] = parseCsv(typeof text === 'string' ? text : '');
  const rows = records
    .map((fields, index) => ({ fields, line: index + 2 }))
    .filter(({ fields }) => fields.some((field) => field.trim()));
  if (!header || !rows.length) throw new CustomError('csv_empty', 400);
  if (rows.length > CSV_IMPORT_MAX_ROWS) throw new CustomError('csv_too_many_rows', 400);
  const columns = header.map((name) => name.trim().toLowerCase());
  const missing = COURT_DIVISION_CSV_REQUIRED.filter((column) => !columns.includes(column));
  if (missing.length) throw new CustomError('csv_invalid_header', 400, missing.join(', '));

  const result: CourtDivisionImportResult = { created: 0, skipped: [], rejected: [] };
  for (const { fields, line } of rows) {
    const get = (column: CourtDivisionCsvColumn) => (fields[columns.indexOf(column)] ?? '').trim();
    const parsed = createCourtDivisionSchema.safeParse({
      courtType: COURT_TYPE_CSV[get('justica').toLowerCase()] ?? get('justica'),
      name: get('vara'),
      court: get('tribunal'),
      state: get('uf').toUpperCase(),
      city: get('cidade'),
      address: get('endereco'),
      phones: get('telefones'),
      email: get('email'),
      virtualDesk: get('balcao_virtual'),
    });
    const note = courtDivisionNoteSchema.safeParse({ text: get('observacoes') });
    if (!parsed.success || !note.success) {
      const field = parsed.success ? 'note' : String(parsed.error.issues[0]?.path[0] ?? '');
      result.rejected.push({ line, column: COLUMN_OF[field], reason: 'invalid_data' satisfies ApiMessageKey });
      continue;
    }
    try {
      const created = await courtDivisionRepository.create(parsed.data);
      if (note.data.text) await courtDivisionRepository.saveNote(tenantId, created.id, note.data.text);
      result.created++;
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      // Already registered: the importer's note goes there unless the office already has one.
      const { state, city, name } = parsed.data;
      const existing = note.data.text ? await courtDivisionRepository.findIdByKey(state, city, name) : null;
      if (existing) await courtDivisionRepository.addNote(tenantId, existing, note.data.text);
      result.skipped.push({ line, name });
    }
  }
  return result;
};
