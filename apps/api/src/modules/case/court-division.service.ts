import {
  type ApiMessageKey,
  COURT_DIVISION_CSV_REQUIRED,
  COURT_TYPE_CSV,
  type CourtDivisionCsvColumn,
  CSV_IMPORT_MAX_ROWS,
  courtDivisionNoteSchema,
  createCourtDivisionSchema,
} from '@ethica/contracts';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as courtDivisionRepository from './court-division.repository.js';
import type {
  CourtDivisionImportResult,
  CourtDivisionRecord,
  CreateCourtDivision,
  ListCourtDivisionsQuery,
  UpdateCourtDivision,
} from './court-division.schema.js';
import { parseCsv } from './import.service.js';

const isDuplicateKey = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 11000;

// The same division in the same city (case and accents ignored) is registered once for all offices (AD-151).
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

export const saveNote = async (tenantId: string, id: string, text: string): Promise<void> => {
  if (!(await courtDivisionRepository.exists(id))) throw new CustomError('not_found', 404);
  await courtDivisionRepository.saveNote(tenantId, id, text);
};

export const updateCourtDivision = async (id: string, data: UpdateCourtDivision): Promise<CourtDivisionRecord> => {
  try {
    const updated = await courtDivisionRepository.update(id, data);
    if (!updated) throw new CustomError('not_found', 404);
    return updated;
  } catch (e) {
    if (isDuplicateKey(e)) throw new CustomError('already_exists', 409);
    throw e;
  }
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
      result.skipped.push({ line, name: parsed.data.name });
    }
  }
  return result;
};
