import { courtDivisionName, type ProspectStage } from '@ethica/contracts';
import {
  COURT_DIVISION_COLLATION,
  CourtDivision,
  type CourtDivisionDocument,
  DjenPublication,
  type DjenPublicationDocument,
  DjenReadDay,
  type DjenReadDayDocument,
  dateInDisplayTz,
  findMunicipality,
  ProspectProcess,
  type ProspectProcessDocument,
} from '@ethica/db';
import {
  type Classification,
  COURT_STATES,
  cityOfUnit,
  classify,
  cleanText,
  courtTypeOf,
  DjenBlockedError,
  type DjenClient,
  type DjenItem,
  DjenRetryableError,
  expertNames,
  isRelevant,
  type LawyerSide,
  lawyerSides,
  oabKey,
} from '@ethica/djen';
import { addDays } from './format.js';

// Daily DJEN reading (prospecção, stage 3, AD-323): one reading for every office. Every TRT and TJ, every phrase,
// the day before; only the publications with a stage are kept (tenant-free), grouped by process and linked to the
// shared court division. One search at a time: the client keeps the pace of the API.

// Exact phrases of the search (base of terms: .specs/features/prospeccao-djen/termos-especialidades.md).
export const DJEN_PHRASES = [
  'perito nomeado',
  'perita nomeada',
  'nomeio como perito',
  'nomeio como perita',
  'nomeio o perito',
  'nomeio a perita',
  'nomeio perito',
  'nomeação de perito',
  'nomeio para atuar como perito',
  'designo como perito',
  'em caso de recusa',
  'perícia',
];
// TRT1…TRT24 and the 27 TJs.
export const DJEN_COURTS = Object.keys(COURT_STATES);
// The API counts up to about 10 thousand: a search at the cap may have more, so the day says it (never in silence).
export const DJEN_COUNT_CAP = 10_000;
// Waits before each new attempt of a search that failed for a transient reason (429, 5xx, network, empty page).
export const DJEN_RETRY_DELAYS_MS = [5_000, 30_000, 120_000];
// The window of an opportunity: the first reading also brings the 15 days before.
const BACKFILL_DAYS = 15;
const RETENTION_DAYS = 90;

const SIDE_BY_POLO: Record<string, LawyerSide> = { A: 'plaintiff', P: 'defendant' };
const DEADLINE_DAYS = 15;

const log = (event: string, extra: object) => console.log(JSON.stringify({ event, ...extra }));

// Deadline each stage opens, from the day of the publication.
const closesOn = (stage: ProspectStage, day: string, result: Classification): string | undefined => {
  if (stage === 'examination_scheduled') return result.examinationDate;
  if (stage === 'report_filed') return addDays(day, result.deadlineDays ?? DEADLINE_DAYS);
  return addDays(day, DEADLINE_DAYS);
};

// The cancellation date as the DJEN writes it; one it does not parse (format never seen cancelled) is the run's.
const cancelledAt = (value: string | null | undefined, now: Date): Date => {
  const date = value ? new Date(value) : now;
  return Number.isNaN(date.getTime()) ? now : date;
};

// Same person, same entry: the new reading fills what the old one did not know (an unknown side keeps the old one).
const mergeBy = <T extends object>(old: T[], fresh: T[], key: (value: T) => string): T[] => {
  const byKey = new Map(old.map((value) => [key(value), value]));
  for (const value of fresh) {
    const known = Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined));
    byKey.set(key(value), { ...byKey.get(key(value)), ...known } as T);
  }
  return [...byKey.values()];
};
const lawyerKey = (lawyer: { name: string; oab: string; state: string }) =>
  oabKey({ numero_oab: lawyer.oab, uf_oab: lawyer.state }) || lawyer.name.toLowerCase();

type CourtCount = DjenReadDayDocument['courts'][number];
type DivisionId = CourtDivisionDocument['_id'];

export const readDjen = async (
  deps: {
    djen: DjenClient;
    // Overrides for the tests and a manual run: which courts and days, and how to wait between attempts.
    courts?: string[];
    days?: string[];
    sleep?: (ms: number) => Promise<void>;
  },
  now: Date,
): Promise<DjenReadDayDocument> => {
  const startedAt = new Date();
  const runDay = addDays(dateInDisplayTz(now), -1);
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  // A partial day also counts as read: a TJ at the cap every day would otherwise repeat the backfill forever.
  const hasRun = await DjenReadDay.exists({ status: { $in: ['done', 'partial'] } });
  const days =
    deps.days ??
    (hasRun
      ? [runDay]
      : Array.from({ length: BACKFILL_DAYS + 1 }, (_, index) => addDays(runDay, index - BACKFILL_DAYS)));
  const courts = deps.courts ?? DJEN_COURTS;

  const counts = new Map<string, CourtCount>(
    courts.map((court) => [court, { court, read: 0, kept: 0, capped: false, failed: false }]),
  );
  let withoutDivision = 0;
  // Organ id → division of the run (null: the organ has no recognizable city).
  const divisions = new Map<number, DivisionId | null>();

  const divisionOf = async (court: string, orgId: number, orgName: string): Promise<DivisionId | null> => {
    const cached = divisions.get(orgId);
    if (cached !== undefined) return cached;
    let id = (await CourtDivision.findOne({ djenOrgIds: orgId }, { _id: 1 }).lean())?._id ?? null;
    const place = id ? undefined : cityOfUnit(court, orgName, findMunicipality);
    if (place) {
      const name = courtDivisionName(orgName);
      const same = await CourtDivision.findOne({ state: place.state, city: place.city, name }, { _id: 1 })
        .collation(COURT_DIVISION_COLLATION)
        .lean();
      if (same) {
        await CourtDivision.updateOne({ _id: same._id }, { $addToSet: { djenOrgIds: orgId } });
        id = same._id;
      } else {
        // The IBGE municipality, like a division registered by hand.
        const municipality = findMunicipality(place.state, place.city);
        const created = await CourtDivision.create({
          courtType: courtTypeOf(court),
          name,
          court,
          state: place.state,
          city: place.city,
          djenOrgIds: [orgId],
          ...(municipality && {
            ibgeCode: municipality.ibgeCode,
            location: { lat: municipality.lat, lng: municipality.lng },
          }),
        });
        id = created._id;
        log('worker.djen_read_division_created', { court, orgId, name, city: place.city, state: place.state });
      }
    }
    divisions.set(orgId, id);
    return id;
  };

  // Writes one relevant publication and its process; `related` are the publications of the process read in this
  // court and day, for the lawyers' side.
  const keep = async (court: string, day: string, item: DjenItem, result: Classification, related: DjenItem[]) => {
    const text = cleanText(item.texto);
    const orgId = item.idOrgao ?? 0;
    const orgName = item.nomeOrgao?.trim() ?? '';
    const division = orgId && orgName ? await divisionOf(court, orgId, orgName) : null;
    if (!division) withoutDivision += 1;
    const processNumber = item.numeroprocessocommascara || item.numero_processo;
    const cancelled = Boolean(item.data_cancelamento) || (item.status !== undefined && item.status !== 'P');
    const sides = lawyerSides(related);
    const parties = (item.destinatarios ?? []).map(({ nome, polo }) => ({
      name: nome,
      side: SIDE_BY_POLO[polo ?? ''],
    })) as DjenPublicationDocument['parties'];
    const lawyers = (item.destinatarioadvogados ?? []).map(({ advogado }) => ({
      name: advogado.nome,
      oab: advogado.numero_oab ?? '',
      state: advogado.uf_oab ?? '',
      side: sides.get(oabKey(advogado)),
    }));
    const experts = expertNames(text);

    const publication = await DjenPublication.findOneAndUpdate(
      { djenId: item.id },
      {
        $set: {
          court,
          orgId,
          orgName,
          processNumber,
          day,
          kind: item.tipoComunicacao ?? '',
          text,
          parties,
          lawyers,
          stages: result.stages,
          specialties: result.specialties,
          experts,
          ...(division && { CourtDivision: division }),
          ...(item.nomeClasse && { className: item.nomeClasse }),
          ...(item.link && { link: item.link }),
          ...(item.hash && { certificateHash: item.hash }),
          ...(cancelled && {
            cancelledAt: cancelledAt(item.data_cancelamento, now),
            ...(item.motivo_cancelamento && { cancelReason: item.motivo_cancelamento }),
          }),
        },
        ...(!cancelled && { $unset: { cancelledAt: 1, cancelReason: 1 } }),
      },
      { upsert: true, returnDocument: 'after', projection: { _id: 1 } },
    ).lean();
    if (!publication) return;

    const existing = await ProspectProcess.findOne({ processNumber }).lean();
    const stages: ProspectProcessDocument['stages'] = (existing?.stages ?? []).map((entry) =>
      entry.DjenPublication.equals(publication._id) ? { ...entry, cancelled } : entry,
    );
    for (const stage of result.stages) {
      if (stages.some((entry) => entry.stage === stage && entry.DjenPublication.equals(publication._id))) continue;
      const deadline = closesOn(stage, day, result);
      stages.push({ stage, day, DjenPublication: publication._id, cancelled, ...(deadline && { closesOn: deadline }) });
    }
    await ProspectProcess.updateOne(
      { processNumber },
      {
        $set: {
          court,
          orgName,
          stages,
          specialties: [...new Set([...(existing?.specialties ?? []), ...result.specialties])],
          parties: mergeBy(existing?.parties ?? [], parties, (party) => party.name.toLowerCase()),
          lawyers: mergeBy(existing?.lawyers ?? [], lawyers, lawyerKey),
          experts: mergeBy(existing?.experts ?? [], experts, (expert) => expert.name.toLowerCase()),
          lastDay: existing && existing.lastDay > day ? existing.lastDay : day,
          ...(division && { CourtDivision: division }),
          ...(item.nomeClasse && { className: item.nomeClasse }),
        },
      },
      { upsert: true },
    );
  };

  // Reads one court on one day, every phrase; a transient error retries the phrase (the publications already seen
  // are skipped), and after the last attempt the court gives up for the day.
  const readCourtDay = async (court: string, day: string) => {
    const count = counts.get(court) as CourtCount;
    const seen = new Set<number>();
    const byProcess = new Map<string, DjenItem[]>();
    for (const text of DJEN_PHRASES) {
      for (let attempt = 0; ; attempt += 1) {
        try {
          for await (const page of deps.djen.search({ court, text, day })) {
            if (page.count >= DJEN_COUNT_CAP && !count.capped) {
              count.capped = true;
              log('worker.djen_read_capped', { court, day, text, count: page.count });
            }
            for (const item of page.items) {
              if (seen.has(item.id)) continue;
              seen.add(item.id);
              count.read += 1;
              const result = classify(cleanText(item.texto));
              if (!isRelevant(result)) continue;
              const processNumber = item.numeroprocessocommascara || item.numero_processo;
              const related = [...(byProcess.get(processNumber) ?? []), item];
              byProcess.set(processNumber, related);
              await keep(court, day, item, result, related);
              count.kept += 1;
            }
          }
          break;
        } catch (error) {
          if (!(error instanceof DjenRetryableError)) throw error;
          const delay = DJEN_RETRY_DELAYS_MS[attempt];
          log('worker.djen_read_retry', { court, day, text, attempt: attempt + 1, message: error.message });
          if (delay === undefined) {
            count.failed = true;
            return;
          }
          await sleep(delay);
        }
      }
    }
  };

  let blocked = false;
  try {
    for (const day of days) for (const court of courts) await readCourtDay(court, day);
  } catch (error) {
    if (!(error instanceof DjenBlockedError)) throw error;
    blocked = true;
    log('worker.djen_read_blocked', { day: runDay, message: error.message });
  }

  if (!blocked) {
    const cutoff = addDays(runDay, -RETENTION_DAYS);
    await ProspectProcess.deleteMany({ lastDay: { $lt: cutoff } });
    await DjenPublication.deleteMany({ day: { $lt: cutoff } });
  }
  const courtCounts = [...counts.values()];
  const status = blocked ? 'blocked' : courtCounts.some((court) => court.failed || court.capped) ? 'partial' : 'done';
  return (await DjenReadDay.findOneAndUpdate(
    { day: runDay },
    { $set: { status, courts: courtCounts, withoutDivision, startedAt, finishedAt: new Date() } },
    { upsert: true, returnDocument: 'after' },
  ).lean()) as DjenReadDayDocument;
};
