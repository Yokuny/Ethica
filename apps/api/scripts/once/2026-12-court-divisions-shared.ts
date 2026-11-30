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
//   pnpm --filter api exec tsx --env-file=<env file> scripts/once/2026-12-court-divisions-shared.ts \
//     [--apply [--accept-court-type-conflicts]]
//
// Without --apply it only prints what it would do. It reads the raw collections: the models describe the new shape.
// The courtType of the oldest record stays; groups whose records disagree on it are listed, and --apply refuses
// (exits with an error listing them, writing nothing) until they are fixed by hand or --accept-court-type-conflicts
// says the oldest courtType may stay.
//
// Deploy sequence (the old API filters by Tenant and lists nothing after the $unset; the new API does not boot while
// duplicates exist, its syncIndexes builds the unique index):
//   1. --dry-run against production and review the summary;
//   2. stop the old API or put it in maintenance (or accept a short window in which a new division may slip in);
//   3. --apply;
//   4. deploy the new code.
// If the final syncIndexes fails (a duplicate created during the window), run --apply again: it merges it.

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

// `existing` is the text of the office's note already saved on the kept division, if any.
type Note = { Tenant: ObjectId; CourtDivision: ObjectId; text: string; existing?: string };

type Update = { _id: ObjectId; $set: Record<string, unknown>; $unset: Record<string, ''> };

export type MergeSummary = {
  divisionsBefore: number;
  divisionsAfter: number;
  groupsMerged: number;
  conflicts: Partial<Record<CourtDivisionSuggestionField, number>>;
  suggestions: number;
  notesMoved: number;
  notesAppended: number;
  divisionsUpdated: number;
  legacyFields: number;
  oldIndex: boolean;
  withoutIbge: string[];
  courtTypeConflicts: string[];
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

export const mergeCourtDivisions = async (apply: boolean, acceptCourtTypeConflicts = false): Promise<MergeSummary> => {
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
    notesAppended: 0,
    divisionsUpdated: 0,
    legacyFields: groups.flatMap((group) => group.docs).filter((doc) => 'Tenant' in doc || 'notes' in doc).length,
    oldIndex: Boolean(oldIndex),
    withoutIbge: [],
    courtTypeConflicts: [],
    changes: 0,
  };

  // Notes already saved on the divisions that stay: a legacy text they lack is appended, never dropped.
  const savedNotes = await notes
    .find<{ Tenant: ObjectId; CourtDivision: ObjectId; text: string }>({
      CourtDivision: { $in: groups.map(({ docs }) => (docs[0] as OldDivision)._id) },
    })
    .toArray();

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
    const courtTypes = [...new Set(docs.map((doc) => doc.courtType))];
    if (courtTypes.length > 1) {
      summary.courtTypeConflicts.push(
        `${kept.name} — ${city}/${kept.state}: ${courtTypes.join(', ')} (fica ${kept.courtType})`,
      );
    }

    const groupNotes: Note[] = [];
    for (const doc of docs) {
      const text = doc.notes?.trim();
      if (!text || !doc.Tenant) continue;
      const same = groupNotes.find((note) => note.Tenant.equals(doc.Tenant));
      if (same) same.text = `${same.text}\n\n${text}`;
      else groupNotes.push({ Tenant: doc.Tenant, CourtDivision: kept._id, text });
    }
    for (const note of groupNotes) {
      note.existing = savedNotes.find(
        (saved) => saved.CourtDivision.equals(kept._id) && saved.Tenant.equals(note.Tenant),
      )?.text;
    }
    const pendingNotes = groupNotes.filter((note) => !note.existing?.includes(note.text));

    const changed = Object.keys(update.$set).length + Object.keys(update.$unset).length > 0;
    if (changed) update.$set.updatedAt = new Date();
    return { update: changed ? update : undefined, duplicates, groupSuggestions, groupNotes: pendingNotes };
  });

  summary.suggestions = plans.reduce((total, plan) => total + plan.groupSuggestions.length, 0);
  const allNotes = plans.flatMap((plan) => plan.groupNotes);
  summary.notesMoved = allNotes.filter((note) => note.existing === undefined).length;
  summary.notesAppended = allNotes.length - summary.notesMoved;
  summary.divisionsUpdated = plans.filter((plan) => plan.update).length;
  summary.changes =
    summary.divisionsBefore -
    summary.divisionsAfter +
    summary.suggestions +
    summary.notesMoved +
    summary.notesAppended +
    summary.divisionsUpdated +
    summary.legacyFields +
    Number(summary.oldIndex);

  if (!apply) return summary;
  if (summary.courtTypeConflicts.length && !acceptCourtTypeConflicts) {
    throw new Error(
      [
        'Grupos com esfera diferente: corrija à mão ou rode com --accept-court-type-conflicts para manter a da mais antiga.',
        ...summary.courtTypeConflicts.map((division) => `  - ${division}`),
      ].join('\n'),
    );
  }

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
    for (const { Tenant, CourtDivision: division, text, existing } of groupNotes) {
      await notes.updateOne(
        { Tenant, CourtDivision: division },
        existing === undefined
          ? { $setOnInsert: { text, createdAt: now, updatedAt: now } }
          : { $set: { text: `${existing}\n\n${text}`, updatedAt: now } },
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
      `Notas completadas (o escritório já tinha nota): ${summary.notesAppended}`,
      `Varas atualizadas: ${summary.divisionsUpdated}`,
      `Varas com Tenant/notes: ${summary.legacyFields}`,
      `Índice antigo { Tenant, state, city, name }: ${summary.oldIndex ? 'presente' : 'ausente'}`,
      `Varas sem município do IBGE: ${summary.withoutIbge.length}`,
      ...summary.withoutIbge.map((division) => `  - ${division}`),
      `Grupos com esfera diferente: ${summary.courtTypeConflicts.length}`,
      ...summary.courtTypeConflicts.map((division) => `  - ${division}`),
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
    print(await mergeCourtDivisions(apply, process.argv.includes('--accept-court-type-conflicts')), apply);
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
