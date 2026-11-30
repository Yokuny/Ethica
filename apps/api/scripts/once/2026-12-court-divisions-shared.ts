import { pathToFileURL } from 'node:url';
import {
  type BrazilianState,
  COURT_DIVISION_SUGGESTION_FIELDS,
  type CourtDivisionSuggestionField,
} from '@ethica/contracts';
import {
  COURT_DIVISION_COLLATION,
  CourtDivision,
  type CourtDivisionDocument,
  CourtDivisionNote,
  CourtDivisionSuggestion,
  connect,
  disconnect,
  findMunicipality,
} from '@ethica/db';
import { pickWinner, sameValue } from '../../src/modules/case/court-division.suggestion.js';

// One-off (AD-321): merges every office's court divisions into the shared base. Divisions with the same state, city
// and name (case and accents ignored, the new index's collation) become one: the oldest stays; a field the offices
// filled differently becomes suggestions with each office's correct vote and the winner is written; each office's
// `notes` becomes its CourtDivisionNote; ibgeCode/location are filled; the duplicates, the `Tenant`/`notes` fields
// and the old index { Tenant, state, city, name } go away and the new indexes are created. A blank value is "the
// office had nothing", not a vote. Running it again changes nothing.
//
//   pnpm --filter api exec tsx --env-file=<env file> scripts/once/2026-12-court-divisions-shared.ts [--apply]
//
// Without --apply it only prints what it would do. It reads the raw collections: the models describe the new shape.

type ObjectId = CourtDivisionDocument['_id'];

type OldDivision = Omit<CourtDivisionDocument, 'djenOrgIds'> & {
  Tenant?: ObjectId;
  notes?: string;
  djenOrgIds?: number[];
};

type Suggestion = {
  CourtDivision: ObjectId;
  field: CourtDivisionSuggestionField;
  value: string;
  Tenant?: ObjectId;
  votes: { Tenant: ObjectId; correct: boolean }[];
  score: number;
  createdAt: Date;
};

type Note = { Tenant: ObjectId; CourtDivision: ObjectId; text: string };

type Update = { _id: ObjectId; $set: Record<string, unknown>; $unset: Record<string, ''> };

export type MergeSummary = {
  divisionsBefore: number;
  divisionsAfter: number;
  groupsMerged: number;
  conflicts: Partial<Record<CourtDivisionSuggestionField, number>>;
  suggestions: number;
  notesMoved: number;
  divisionsUpdated: number;
  legacyFields: number;
  oldIndex: boolean;
  withoutIbge: string[];
  changes: number;
};

const OLD_INDEX_KEY = { Tenant: 1, state: 1, city: 1, name: 1 };

const collections = () => {
  const db = CourtDivision.db.db;
  if (!db) throw new Error('Sem conexão com o banco.');
  return {
    divisions: db.collection<OldDivision>(CourtDivision.collection.name),
    notes: db.collection(CourtDivisionNote.collection.name),
    suggestions: db.collection(CourtDivisionSuggestion.collection.name),
  };
};

const sameKey = (key: Record<string, unknown>): boolean => JSON.stringify(key) === JSON.stringify(OLD_INDEX_KEY);

export const mergeCourtDivisions = async (apply: boolean): Promise<MergeSummary> => {
  const { divisions, notes, suggestions } = collections();
  const indexes = await divisions.indexes().catch(() => []);
  const oldIndex = indexes.find((index) => sameKey(index.key));

  const groups = await divisions
    .aggregate<{ docs: OldDivision[] }>(
      [
        { $sort: { createdAt: 1, _id: 1 } },
        { $group: { _id: { state: '$state', city: '$city', name: '$name' }, docs: { $push: '$$ROOT' } } },
      ],
      { collation: COURT_DIVISION_COLLATION, allowDiskUse: true },
    )
    .toArray();

  const summary: MergeSummary = {
    divisionsBefore: groups.reduce((total, group) => total + group.docs.length, 0),
    divisionsAfter: groups.length,
    groupsMerged: groups.filter((group) => group.docs.length > 1).length,
    conflicts: {},
    suggestions: 0,
    notesMoved: 0,
    divisionsUpdated: 0,
    legacyFields: groups.flatMap((group) => group.docs).filter((doc) => 'Tenant' in doc || 'notes' in doc).length,
    oldIndex: Boolean(oldIndex),
    withoutIbge: [],
    changes: 0,
  };

  const plans = groups.map(({ docs }) => {
    const [kept, ...duplicates] = docs as [OldDivision, ...OldDivision[]];
    const update: Update = { _id: kept._id, $set: {}, $unset: {} };
    const groupSuggestions: Suggestion[] = [];
    const winners: Partial<Record<CourtDivisionSuggestionField, string>> = {};

    for (const field of COURT_DIVISION_SUGGESTION_FIELDS) {
      const values: { value: string; Tenant?: ObjectId; voters: ObjectId[]; createdAt: Date }[] = [];
      for (const doc of docs) {
        const value = doc[field]?.trim();
        if (!value) continue;
        // One vote per office: its oldest record speaks for it.
        if (doc.Tenant && values.some((item) => item.voters.some((voter) => voter.equals(doc.Tenant)))) continue;
        const same = values.find((item) => sameValue(item.value, value));
        if (same) {
          if (doc.Tenant) same.voters.push(doc.Tenant);
        } else
          values.push({ value, Tenant: doc.Tenant, voters: doc.Tenant ? [doc.Tenant] : [], createdAt: doc.createdAt });
      }
      if (values.length > 1) {
        summary.conflicts[field] = (summary.conflicts[field] ?? 0) + 1;
        for (const item of values) {
          groupSuggestions.push({
            CourtDivision: kept._id,
            field,
            value: item.value,
            ...(item.Tenant && { Tenant: item.Tenant }),
            votes: item.voters.map((Tenant) => ({ Tenant, correct: true })),
            score: item.voters.length,
            createdAt: item.createdAt,
          });
        }
      }
      winners[field] =
        values.length > 1
          ? pickWinner(
              values.map((item) => ({ value: item.value, score: item.voters.length, createdAt: item.createdAt })),
            )
          : (values[0]?.value ?? '');
      const current = kept[field] ?? '';
      if (winners[field] !== current) {
        if (winners[field]) update.$set[field] = winners[field];
        else update.$unset[field] = '';
      }
    }

    const city = winners.city || kept.city;
    const municipality = findMunicipality(kept.state as BrazilianState, city);
    if (municipality) {
      const location = { lat: municipality.lat, lng: municipality.lng };
      if (kept.ibgeCode !== municipality.ibgeCode) update.$set.ibgeCode = municipality.ibgeCode;
      if (kept.location?.lat !== location.lat || kept.location?.lng !== location.lng) update.$set.location = location;
    } else {
      summary.withoutIbge.push(`${kept.name} — ${city}/${kept.state}`);
      if (kept.ibgeCode !== undefined) update.$unset.ibgeCode = '';
      if (kept.location !== undefined) update.$unset.location = '';
    }
    if (!Array.isArray(kept.djenOrgIds)) update.$set.djenOrgIds = [];

    const groupNotes: Note[] = [];
    for (const doc of docs) {
      const text = doc.notes?.trim();
      if (!text || !doc.Tenant) continue;
      const same = groupNotes.find((note) => note.Tenant.equals(doc.Tenant));
      if (same) same.text = `${same.text}\n\n${text}`;
      else groupNotes.push({ Tenant: doc.Tenant, CourtDivision: kept._id, text });
    }

    const changed = Object.keys(update.$set).length + Object.keys(update.$unset).length > 0;
    if (changed) update.$set.updatedAt = new Date();
    return { update: changed ? update : undefined, duplicates, groupSuggestions, groupNotes };
  });

  summary.suggestions = plans.reduce((total, plan) => total + plan.groupSuggestions.length, 0);
  summary.notesMoved = plans.reduce((total, plan) => total + plan.groupNotes.length, 0);
  summary.divisionsUpdated = plans.filter((plan) => plan.update).length;
  summary.changes =
    summary.divisionsBefore -
    summary.divisionsAfter +
    summary.suggestions +
    summary.notesMoved +
    summary.divisionsUpdated +
    summary.legacyFields +
    Number(summary.oldIndex);

  if (!apply) return summary;

  if (oldIndex?.name) await divisions.dropIndex(oldIndex.name);
  const now = new Date();
  for (const { update, duplicates, groupSuggestions, groupNotes } of plans) {
    // Suggestions and notes first, the duplicates last: a run that stops halfway can be repeated.
    for (const { CourtDivision: division, field, value, ...rest } of groupSuggestions) {
      await suggestions.updateOne(
        { CourtDivision: division, field, value },
        { $setOnInsert: rest },
        { upsert: true, collation: COURT_DIVISION_COLLATION },
      );
    }
    for (const { Tenant, CourtDivision: division, text } of groupNotes) {
      await notes.updateOne(
        { Tenant, CourtDivision: division },
        { $setOnInsert: { text, createdAt: now, updatedAt: now } },
        { upsert: true },
      );
    }
    if (update) {
      const { _id, $set, $unset } = update;
      await divisions.updateOne({ _id }, { $set, ...(Object.keys($unset).length && { $unset }) });
    }
    if (duplicates.length) await divisions.deleteMany({ _id: { $in: duplicates.map((doc) => doc._id) } });
  }
  await divisions.updateMany(
    { $or: [{ Tenant: { $exists: true } }, { notes: { $exists: true } }] },
    { $unset: { Tenant: '', notes: '' } },
  );
  await CourtDivision.syncIndexes();
  await CourtDivisionNote.syncIndexes();
  await CourtDivisionSuggestion.syncIndexes();
  return summary;
};

const print = (summary: MergeSummary, apply: boolean): void => {
  const conflicts = Object.entries(summary.conflicts).map(([field, count]) => `${field}: ${count}`);
  console.log(
    [
      `Varas antes: ${summary.divisionsBefore}`,
      `Varas depois: ${summary.divisionsAfter}`,
      `Grupos fundidos: ${summary.groupsMerged}`,
      `Conflitos por campo: ${conflicts.length ? conflicts.join(', ') : 'nenhum'}`,
      `Sugestões criadas: ${summary.suggestions}`,
      `Notas movidas: ${summary.notesMoved}`,
      `Varas atualizadas: ${summary.divisionsUpdated}`,
      `Varas com Tenant/notes: ${summary.legacyFields}`,
      `Índice antigo { Tenant, state, city, name }: ${summary.oldIndex ? 'presente' : 'ausente'}`,
      `Varas sem município do IBGE: ${summary.withoutIbge.length}`,
      ...summary.withoutIbge.map((division) => `  - ${division}`),
      summary.changes
        ? `${apply ? 'Aplicado' : 'Mudanças previstas'}: ${summary.changes}${apply ? '' : ' (rode com --apply para gravar)'}`
        : 'Nada a mudar.',
    ].join('\n'),
  );
};

const main = async (): Promise<void> => {
  const apply = process.argv.includes('--apply');
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI ausente: rode com --env-file.');
  // No automatic indexes or collections: the dry-run writes nothing; --apply creates them at the end.
  await connect(uri, { autoIndex: false, autoCreate: false });
  console.log(`Banco: ${CourtDivision.db.host}/${CourtDivision.db.name} — ${apply ? '--apply' : '--dry-run'}`);
  try {
    print(await mergeCourtDivisions(apply), apply);
  } finally {
    await disconnect();
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
