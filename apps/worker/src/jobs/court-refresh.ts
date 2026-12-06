import {
  CASE_FILL_RULE,
  CASE_FINISHED_RULE,
  caseFillOf,
  courtDivisionName,
  courtFinishing,
  FEES_COLLECTION_CODES,
  isPaymentAvailable,
  isPaymentIntent,
  matchRules,
  PAYMENT_RULE,
  proposalFits,
  type RuleMatch,
} from '@ethica/contracts';
import { type DatajudClient, DatajudError, DatajudRetryableError } from '@ethica/datajud';
import {
  CaseCourtSync,
  CourtProcess,
  CourtSyncDay,
  dateInDisplayTz,
  hasPendingSuggestion,
  incomeOfCases,
  listTrackedCases,
  type TrackedCase,
  WorkerJob,
} from '@ethica/db';
import { insertCaseNotice, insertCourtMovementNotice, insertSuggestion } from '../queue/notification-writes.js';
import { enqueue } from '../queue/queue.js';

// Tracking in court (ADT-02, AD-277): once a day the cases of offices with the Automação Datajud are grouped
// by court and queried in batches. Every successful query is recorded (a case not found keeps only the date,
// PAC-02); a failed one records nothing and the batch is retried. The first time the court brings the process
// only records what it saw (baseline); afterwards
// each new movement enters one notice per case and day, and a movement a rule recognizes becomes a suggestion
// (the latest per rule) when it still fits the case. Nothing here changes a case (AD-268).

export const BATCH_SIZE = 50;
// The limit of a batch is its day, not a count (AD-355): on 2026-12-01 and 02 the TRT16 refused 12 attempts in four
// hours and the batch gave up before 09:05. With the backoff of the queue capped at 30 minutes, 48 attempts cover
// the 24 hours; a batch claimed after its day ends without calling (`runCourtBatch`).
export const BATCH_MAX_ATTEMPTS = 48;
// Above the longest backoff of the queue (45 minutes with the jitter) plus the timeout of a call: the batch that
// failed always wakes before the ones waiting for it.
export const COURT_HOLD_MS = 60 * 60_000;

export const enqueueCourtRefresh = async (
  now = new Date(),
): Promise<{ batches: number; courts: Record<string, number> }> => {
  const day = dateInDisplayTz(now);
  const byCourt = new Map<string, TrackedCase[]>();
  const byTenant = new Map<string, number>();
  for (const item of await listTrackedCases(now)) {
    byCourt.set(item.court, [...(byCourt.get(item.court) ?? []), item]);
    byTenant.set(item.tenantId, (byTenant.get(item.tenantId) ?? 0) + 1);
  }
  // The day row of each office is born here, with the cases of the run (PAT-06); the batches only count on it.
  for (const [tenantId, tracked] of byTenant) {
    await CourtSyncDay.updateOne({ Tenant: tenantId, day }, { $set: { tracked } }, { upsert: true });
  }
  let batches = 0;
  for (const [court, items] of byCourt) {
    for (let start = 0; start < items.length; start += BATCH_SIZE) {
      const cases = items.slice(start, start + BATCH_SIZE);
      await enqueue(
        'court_refresh_batch',
        { court, day, cases },
        {
          dedupeKey: `court_refresh_batch:${day}:${court}:${start / BATCH_SIZE}`,
          priority: 30,
          maxAttempts: BATCH_MAX_ATTEMPTS,
        },
      );
      batches += 1;
    }
  }
  // Cases per court in the run, for the diagnosis (AD-287): which courts and how big when the 429 comes.
  return { batches, courts: Object.fromEntries([...byCourt].map(([court, items]) => [court, items.length])) };
};

// What the run did for the office that day (PAT-06). A case answered by the court counts once, even when the batch
// is retried (`$ne` + `$addToSet`); no upsert, the row is born at the enqueue.
const countAnswer = (item: TrackedCase, day: string, found: boolean) =>
  CourtSyncDay.updateOne(
    { Tenant: item.tenantId, day, answeredCases: { $ne: item.caseId } },
    { $addToSet: { answeredCases: item.caseId }, $inc: { [found ? 'found' : 'notFound']: 1 } },
  );
const countOnDay = (item: TrackedCase, day: string, field: string, amount = 1) =>
  CourtSyncDay.updateOne({ Tenant: item.tenantId, day }, { $inc: { [field]: amount } });

export const refreshCourtBatch = async (
  datajud: DatajudClient,
  payload: { court: string; day: string; cases: TrackedCase[] },
  now = new Date(),
): Promise<{ processes: number; baselines: number; notices: number; suggestions: number; notFound: number }> => {
  const numbers = [...new Set(payload.cases.map((item) => item.processNumber))];
  const processes = await datajud.fetchProcesses(payload.court, numbers);
  for (const process of processes) {
    await CourtProcess.updateOne(
      { court: process.court, processNumber: process.processNumber, degree: process.degree },
      {
        $set: {
          className: process.className,
          courtUnitName: process.courtUnitName,
          filedAt: process.filedAt,
          subjects: process.subjects,
          sourceUpdatedAt: process.sourceUpdatedAt ? new Date(process.sourceUpdatedAt) : undefined,
          movements: process.movements.map((movement) => ({ ...movement, at: new Date(movement.at) })),
          fetchedAt: now,
        },
      },
      { upsert: true },
    );
  }

  const income = await incomeOfCases(payload.cases.map((item) => item.caseId));
  let baselines = 0;
  let notices = 0;
  let suggestions = 0;
  let notFound = 0;
  for (const item of payload.cases) {
    // Every degree of the process (G1, G2…) is the same process for the case.
    const movements = processes
      .filter((process) => process.processNumber === item.processNumber)
      .flatMap((process) => process.movements);
    const caseKey = { Tenant: item.tenantId, Case: item.caseId };
    await countAnswer(item, payload.day, movements.length > 0);
    // SGD-07: whenever the court finds the process (baseline or not), what it knows fills the empty division and
    // filing day, once per case.
    const found = processes.find((process) => process.processNumber === item.processNumber);
    const fill =
      found &&
      caseFillOf(item, {
        division: found.courtUnitName ? courtDivisionName(found.courtUnitName) : undefined,
        docketingDate: found.filedAt,
      });
    const newest = [...movements].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
    // The newest movement sorts the Automação list (PAT-03).
    const lastMovement = newest && { lastMovementAt: new Date(newest.at), lastMovementName: newest.name };
    if (fill && newest) {
      const id = await insertSuggestion({
        tenantId: item.tenantId,
        caseId: item.caseId,
        court: item.court,
        ruleKey: CASE_FILL_RULE.key,
        ruleVersion: CASE_FILL_RULE.version,
        proposal: { target: 'case_fill', ...fill },
        movement: newest,
        dedupeKey: `suggestion:${item.caseId}:${CASE_FILL_RULE.key}`,
        severity: 'warning',
      });
      if (id) suggestions += 1;
    }
    // Queried and not found (PAC-02): only the date of the query, so the page shows it; a case already synced
    // keeps its baseline.
    if (movements.length === 0) {
      notFound += 1;
      await CaseCourtSync.updateOne(
        caseKey,
        { $set: { court: item.court, processNumber: item.processNumber, syncedAt: now } },
        { upsert: true },
      );
      continue;
    }
    const sync = await CaseCourtSync.findOne(caseKey).lean();
    // First time the court brings the process (never queried, or not found until now): baseline, no notice.
    if (!sync?.baselineAt) {
      await CaseCourtSync.updateOne(
        caseKey,
        {
          $set: {
            court: item.court,
            processNumber: item.processNumber,
            seenMovementKeys: movements.map((movement) => movement.key),
            baselineAt: now,
            syncedAt: now,
            ...lastMovement,
          },
        },
        { upsert: true },
      );
      baselines += 1;
      continue;
    }
    // A court notice of the case, counted on the day only when it is new (the `dedupeKey` keeps a retry out).
    const caseNotice = async (
      notice: Omit<Parameters<typeof insertCaseNotice>[0], 'tenantId' | 'caseId' | 'day'>,
    ): Promise<void> => {
      const inserted = await insertCaseNotice(
        { ...notice, tenantId: item.tenantId, caseId: item.caseId, day: payload.day },
        now,
      );
      if (inserted) await countOnDay(item, payload.day, `notices.${notice.module}`);
    };
    const caseIncome = income.get(item.caseId) ?? { settled: false };
    // SGD-05 (AD-309): by the state of the process, on every query after the baseline, not only on new movements.
    // A pending receipt holds the end of the process until someone decides it (accepted in full or in part, rejected or
    // expired, the next query decides).
    const reviewFees = async () => {
      const collection = movements.filter((movement) => FEES_COLLECTION_CODES.includes(movement.code)).at(-1);
      if (collection && caseIncome.openId) {
        await caseNotice({
          topic: 'fees_collection',
          module: 'finance',
          movement: collection,
          once: `fees_collection:${item.caseId}`,
          transactionId: caseIncome.openId,
        });
      }
      const finishing = courtFinishing(processes.filter((process) => process.processNumber === item.processNumber));
      if (!finishing) return;
      // Includes the receipt created in this same batch, already written above.
      if (await hasPendingSuggestion(item.caseId, PAYMENT_RULE.key)) return;
      if (caseIncome.openId) {
        await caseNotice({
          topic: 'fees_open_finished',
          module: 'finance',
          movement: finishing,
          once: `fees_open_finished:${item.caseId}:${finishing.key}`,
          transactionId: caseIncome.openId,
        });
        return;
      }
      const proposal = caseIncome.settled ? CASE_FINISHED_RULE.propose(item.serviceType) : undefined;
      if (!proposal || proposalFits(item, proposal) !== 'apply') return;
      const id = await insertSuggestion({
        tenantId: item.tenantId,
        caseId: item.caseId,
        court: item.court,
        ruleKey: CASE_FINISHED_RULE.key,
        ruleVersion: CASE_FINISHED_RULE.version,
        proposal,
        movement: finishing,
        dedupeKey: `suggestion:${item.caseId}:${CASE_FINISHED_RULE.key}:${finishing.key}`,
        severity: 'warning',
      });
      if (id) suggestions += 1;
    };
    const seen = new Set(sync.seenMovementKeys);
    const fresh = movements.filter((movement) => !seen.has(movement.key)).sort((a, b) => a.at.localeCompare(b.at));
    // The movements become "seen" only after their notice and suggestions are written (all idempotent by
    // `dedupeKey`): a batch that fails in the middle is retried and loses nothing.
    const markSeen = () =>
      CaseCourtSync.updateOne(
        { _id: sync._id },
        {
          $addToSet: { seenMovementKeys: { $each: fresh.map((movement) => movement.key) } },
          $set: { syncedAt: now, ...lastMovement },
        },
      );
    const latest = fresh.at(-1);
    if (!latest) {
      await reviewFees();
      await markSeen();
      continue;
    }
    const inserted = await insertCourtMovementNotice(
      {
        tenantId: item.tenantId,
        caseId: item.caseId,
        day: payload.day,
        count: fresh.length,
        latest: { code: latest.code, name: latest.name, at: latest.at },
      },
      now,
    );
    if (inserted) {
      notices += 1;
      await countOnDay(item, payload.day, 'notices.expert_cases');
    }
    // The latest movement of each rule (several suspension movements on the same day are one suggestion).
    const byRule = new Map<string, RuleMatch>();
    for (const movement of fresh)
      for (const match of matchRules(movement, item.serviceType)) byRule.set(match.rule.key, match);
    for (const { rule, proposal, movement } of byRule.values()) {
      if (proposalFits(item, proposal) !== 'apply') continue;
      const id = await insertSuggestion({
        tenantId: item.tenantId,
        caseId: item.caseId,
        court: item.court,
        ruleKey: rule.key,
        ruleVersion: rule.version,
        proposal,
        movement,
        dedupeKey: `suggestion:${item.caseId}:${rule.key}:${movement.key}`,
        severity: 'warning',
      });
      if (!id) continue;
      suggestions += 1;
      // Suspended: the court gives no new date, so the pending deadlines need a look (plan, section 4).
      if (rule.key === 'case_suspended') {
        await caseNotice({ topic: 'deadlines_review', module: 'expert_cases', movement });
      }
    }
    // Payment (AD-269, AD-274): the intention is only a notice; the money available is a suggestion, one per
    // case and day (several alvarás on the same day are one), e-mailed right away.
    const intent = fresh.filter(isPaymentIntent).at(-1);
    if (intent) {
      await caseNotice({ topic: 'payment_in_progress', module: 'finance', movement: intent });
    }
    const paid = fresh.filter(isPaymentAvailable).at(-1);
    if (paid) {
      const id = await insertSuggestion({
        tenantId: item.tenantId,
        caseId: item.caseId,
        court: item.court,
        ruleKey: PAYMENT_RULE.key,
        ruleVersion: PAYMENT_RULE.version,
        proposal: { target: 'transaction_installment', date: paid.at.slice(0, 10) },
        movement: paid,
        transactionId: caseIncome.openId,
        dedupeKey: `suggestion:${item.caseId}:${PAYMENT_RULE.key}:${paid.at.slice(0, 10)}`,
        severity: 'critical',
      });
      if (id) {
        suggestions += 1;
        await enqueue('email_immediate', { notificationId: id }, { dedupeKey: `email_immediate:${id}`, priority: 5 });
      }
    }
    await reviewFees();
    await markSeen();
    // Counted after the keys are seen: a retry finds them seen and adds nothing.
    await countOnDay(item, payload.day, 'newMovements', fresh.length);
  }
  return { processes: processes.length, baselines, notices, suggestions, notFound };
};

// The other batches of the court still in the queue (the one running is not `queued`).
const queuedOfCourt = (court: string) => ({
  kind: 'court_refresh_batch',
  status: 'queued' as const,
  'payload.court': court,
});

// Circuit breaker by court, in the queue itself (AD-355). A court that refuses (429, 5xx, timeout, partial answer)
// holds its other batches: their `runAt` moves ahead, so they are never claimed and spend no call nor attempt, and
// the batch that failed is the probe, on the backoff of the queue. An answer releases them. A refusal that does
// not change in the day (400, 401, 403, 404) ends the batch; any other error goes back to the queue alone.
export const runCourtBatch = async (
  datajud: DatajudClient,
  batch: { court: string; day: string; cases: TrackedCase[] },
  now = new Date(),
): Promise<void> => {
  const context = {
    event: 'worker.court_refresh_batch',
    court: batch.court,
    day: batch.day,
    cases: batch.cases.length,
  };
  // The round of the next day already made a new batch for these cases.
  if (batch.day !== dateInDisplayTz(now)) {
    console.log(JSON.stringify({ ...context, expired: true }));
    return;
  }
  try {
    const result = await refreshCourtBatch(datajud, batch, now);
    const released = new Date();
    await WorkerJob.updateMany(
      { ...queuedOfCourt(batch.court), runAt: { $gt: released } },
      { $set: { runAt: released } },
    );
    console.log(JSON.stringify({ ...context, ...result }));
  } catch (e) {
    if (e instanceof DatajudRetryableError) {
      const until = new Date(Date.now() + COURT_HOLD_MS);
      const held = await WorkerJob.updateMany(
        { ...queuedOfCourt(batch.court), runAt: { $lt: until } },
        { $set: { runAt: until } },
      );
      if (held.modifiedCount > 0) {
        console.log(
          JSON.stringify({
            event: 'worker.court_held',
            court: batch.court,
            day: batch.day,
            until: until.toISOString(),
            batches: held.modifiedCount,
          }),
        );
      }
    } else if (e instanceof DatajudError) {
      console.error(JSON.stringify({ ...context, refused: true, message: e.message }));
      return;
    }
    throw e;
  }
};
