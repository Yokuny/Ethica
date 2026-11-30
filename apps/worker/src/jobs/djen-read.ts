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
  WorkerJob,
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
import { enqueue } from '../queue/queue.js';
import { addDays } from './format.js';

// Daily DJEN reading (prospecção, stage 3, AD-323): one reading for every office. At 04:00 the plan enqueues one job
// per court and day (like the court refresh), so the other jobs of the worker run between them. Each job reads every
// phrase of its court and day; only the publications with a stage are kept (tenant-free), grouped by process and
// linked to the shared court division. One search at a time: the client keeps the pace of the API.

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
// The window of an opportunity: a court reads the 15 days before yesterday too, each day until it is read.
const BACKFILL_DAYS = 15;
// After a 403 the other jobs of the hour do not ask (the block is by IP: they would only repeat it).
const BLOCK_PAUSE_MS = 60 * 60_000;
const COURT_JOB_PRIORITY = 50;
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

type CourtEntry = DjenReadDayDocument['courts'][number];
type DivisionId = CourtDivisionDocument['_id'];
type DivisionOf = (orgId: number, orgName: string) => Promise<DivisionId | null>;

const isDuplicateKey = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 11000;

// The entry of the court in the day, replaced at each reading; two jobs of the same day never lose each other's.
const recordCourt = async (day: string, entry: CourtEntry, retry = true): Promise<void> => {
  const { matchedCount } = await DjenReadDay.updateOne(
    { day, 'courts.court': entry.court },
    { $set: { 'courts.$': entry } },
  );
  if (matchedCount) return;
  try {
    await DjenReadDay.updateOne(
      { day, 'courts.court': { $ne: entry.court } },
      { $push: { courts: entry } },
      { upsert: true },
    );
  } catch (e) {
    if (!retry || !isDuplicateKey(e)) throw e;
    await recordCourt(day, entry, false);
  }
};

// Organ of the DJEN → shared division: by the organ id already linked; else by the city in its name, joining the
// division of the same name, city and court (or one registered by hand without a court), or creating it.
const divisionFinder = (court: string): DivisionOf => {
  const cache = new Map<number, DivisionId | null>();
  return async (orgId, orgName) => {
    const cached = cache.get(orgId);
    if (cached !== undefined) return cached;
    let id = (await CourtDivision.findOne({ djenOrgIds: orgId }, { _id: 1 }).lean())?._id ?? null;
    const place = id ? undefined : cityOfUnit(court, orgName, findMunicipality);
    if (place) {
      const name = courtDivisionName(orgName);
      const same = await CourtDivision.findOne(
        { state: place.state, city: place.city, name },
        { _id: 1, court: 1, courtType: 1 },
      )
        .collation(COURT_DIVISION_COLLATION)
        .lean();
      const courtType = courtTypeOf(court);
      if (same && (same.court ? same.court !== court : same.courtType !== courtType)) {
        // Same name and city in another court: the registry keeps one per name and city, so it stays without division.
        log('worker.djen_read_division_conflict', { court, orgId, name, otherCourt: same.court ?? same.courtType });
      } else if (same) {
        await CourtDivision.updateOne({ _id: same._id }, { $addToSet: { djenOrgIds: orgId } });
        id = same._id;
      } else {
        // The IBGE municipality, like a division registered by hand.
        const municipality = findMunicipality(place.state, place.city);
        const created = await CourtDivision.create({
          courtType,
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
    cache.set(orgId, id);
    return id;
  };
};

// Writes one relevant publication and its process; `related` are the publications of the process read in this
// court and day, for the lawyers' side.
const keep = async (
  context: { court: string; day: string; now: Date; divisionOf: DivisionOf },
  item: DjenItem,
  result: Classification,
  related: DjenItem[],
): Promise<boolean> => {
  const { court, day, now } = context;
  const text = cleanText(item.texto);
  const orgId = item.idOrgao ?? 0;
  const orgName = item.nomeOrgao?.trim() ?? '';
  const division = orgId && orgName ? await context.divisionOf(orgId, orgName) : null;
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
  if (!publication) return Boolean(division);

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
  return Boolean(division);
};

// One court on one day (job `djen_read_court`): every phrase, each publication once. A transient error retries the
// phrase with a growing wait (the publications already seen are skipped); after the last one, or on any other error,
// the court is `failed` for the day and the error goes back to the queue. A 403 records `blocked` and ends the job.
export const readDjenCourt = async (
  deps: { djen: DjenClient; sleep?: (ms: number) => Promise<void> },
  { court, day }: { court: string; day: string },
  now: Date,
): Promise<CourtEntry> => {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const entry: CourtEntry = { court, status: 'done', read: 0, kept: 0, capped: false, withoutDivision: 0, readAt: now };
  const recentBlock = await DjenReadDay.findOne(
    { courts: { $elemMatch: { status: 'blocked', readAt: { $gt: new Date(now.getTime() - BLOCK_PAUSE_MS) } } } },
    { 'courts.$': 1 },
  ).lean();
  const blockedAt = recentBlock?.courts[0]?.readAt;
  if (blockedAt) {
    // A skip keeps the time of the real 403, so it never extends the pause.
    const skipped = { ...entry, status: 'blocked' as const, readAt: blockedAt };
    await recordCourt(day, skipped);
    return skipped;
  }
  const context = { court, day, now, divisionOf: divisionFinder(court) };
  const seen = new Set<number>();
  const byProcess = new Map<string, DjenItem[]>();
  const readPhrase = async (text: string) => {
    for await (const page of deps.djen.search({ court, text, day })) {
      if (page.count >= DJEN_COUNT_CAP && !entry.capped) {
        entry.capped = true;
        log('worker.djen_read_capped', { court, day, text, count: page.count });
      }
      for (const item of page.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        entry.read += 1;
        const result = classify(cleanText(item.texto));
        if (!isRelevant(result)) continue;
        const processNumber = item.numeroprocessocommascara || item.numero_processo;
        const related = [...(byProcess.get(processNumber) ?? []), item];
        byProcess.set(processNumber, related);
        if (!(await keep(context, item, result, related))) entry.withoutDivision += 1;
        entry.kept += 1;
      }
    }
  };
  try {
    for (const text of DJEN_PHRASES) {
      for (let attempt = 0; ; attempt += 1) {
        try {
          await readPhrase(text);
          break;
        } catch (error) {
          const delay = DJEN_RETRY_DELAYS_MS[attempt];
          if (!(error instanceof DjenRetryableError) || delay === undefined) throw error;
          log('worker.djen_read_retry', { court, day, text, attempt: attempt + 1, message: error.message });
          await sleep(delay);
        }
      }
    }
  } catch (error) {
    if (error instanceof DjenBlockedError) {
      log('worker.djen_read_blocked', { court, day, message: error.message });
      await recordCourt(day, { ...entry, status: 'blocked' });
      return { ...entry, status: 'blocked' };
    }
    await recordCourt(day, { ...entry, status: 'failed' }).catch(() => undefined);
    throw error;
  }
  await recordCourt(day, entry);
  return entry;
};

// The plan of the day (job `djen_read`, 04:00): for every court, each day of the window (the 15 before yesterday and
// yesterday) not read yet and not already in the queue becomes a job, yesterday first. A court that never read gets
// the whole window; one up to date, only yesterday; a failed or blocked day comes back while it is in the window.
// Then the base drops what is older than 90 days.
export const planDjenRead = async (
  now: Date,
  courts: string[] = DJEN_COURTS,
): Promise<{ jobs: number; courts: Record<string, number> }> => {
  const planDay = dateInDisplayTz(now);
  const yesterday = addDays(planDay, -1);
  const days = Array.from({ length: BACKFILL_DAYS + 1 }, (_, index) => addDays(yesterday, -index));
  const done = new Set(
    (await DjenReadDay.find({ day: { $in: days } }).lean()).flatMap(({ day, courts: entries }) =>
      entries.filter((entry) => entry.status === 'done').map((entry) => `${entry.court}:${day}`),
    ),
  );
  const active = new Set(
    (
      await WorkerJob.find({ kind: 'djen_read_court', status: { $in: ['queued', 'running'] } }, { payload: 1 }).lean()
    ).map(({ payload }) => `${payload?.court}:${payload?.day}`),
  );
  const perCourt: Record<string, number> = {};
  let jobs = 0;
  for (const day of days) {
    for (const court of courts) {
      const key = `${court}:${day}`;
      if (done.has(key) || active.has(key)) continue;
      // The plan day in the key: a day that failed or was blocked is planned again the next day.
      const queued = await enqueue(
        'djen_read_court',
        { court, day },
        { dedupeKey: `djen_read_court:${key}:${planDay}`, priority: COURT_JOB_PRIORITY },
      );
      if (!queued) continue;
      jobs += 1;
      perCourt[court] = (perCourt[court] ?? 0) + 1;
    }
  }
  const cutoff = addDays(yesterday, -RETENTION_DAYS);
  await ProspectProcess.deleteMany({ lastDay: { $lt: cutoff } });
  await DjenPublication.deleteMany({ day: { $lt: cutoff } });
  return { jobs, courts: perCourt };
};
