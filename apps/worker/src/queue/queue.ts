import { WorkerJob, type WorkerJobDocument } from '@fielddesk/db';

// Queue in the database (AD-267, worker plan D4): claim with `findOneAndUpdate` and a lease, priority,
// retry with backoff and jitter, and a `dedupeKey` that keeps one window of the scheduler from running twice.

export type JobHandler = (payload: Record<string, unknown>, now: Date) => Promise<void>;

const isDuplicateKey = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 11000;

// Enqueues once per `dedupeKey`; a key already used returns false.
export const enqueue = async (
  kind: string,
  payload: Record<string, unknown> = {},
  options: { dedupeKey?: string; priority?: number; runAt?: Date; maxAttempts?: number } = {},
): Promise<boolean> => {
  try {
    await WorkerJob.create({
      kind,
      payload,
      priority: options.priority ?? 10,
      runAt: options.runAt,
      dedupeKey: options.dedupeKey,
      maxAttempts: options.maxAttempts,
    });
    return true;
  } catch (e) {
    if (isDuplicateKey(e)) return false;
    throw e;
  }
};

// Which jobs a worker claims (AD-328): the jobs that ask the DJEN (a court and day of the prospecting, the
// publications of the tracked cases) run only where it answers (`only`, a machine with a Brazilian IP), the rest only
// where it does not (`skip`); `all` claims every job.
export type DjenMode = 'all' | 'skip' | 'only';
export type JobScope = { kind?: { $in: string[] } | { $nin: string[] } };
const DJEN_JOBS = ['djen_read_court', 'djen_read_cases'];
export const jobScope = (mode: DjenMode): JobScope =>
  mode === 'only' ? { kind: { $in: DJEN_JOBS } } : mode === 'skip' ? { kind: { $nin: DJEN_JOBS } } : {};

// A queued job whose time came, or a running one whose worker died (lease over), within the worker's scope.
export const claim = async (
  instance: string,
  leaseMs: number,
  now = new Date(),
  scope: JobScope = {},
): Promise<WorkerJobDocument | null> =>
  WorkerJob.findOneAndUpdate(
    {
      ...scope,
      $or: [
        { status: 'queued', runAt: { $lte: now } },
        { status: 'running', lockedUntil: { $lt: now } },
      ],
    },
    {
      $set: { status: 'running', lockedBy: instance, lockedUntil: new Date(now.getTime() + leaseMs) },
      $inc: { attempts: 1 },
    },
    { sort: { priority: 1, runAt: 1 }, returnDocument: 'after' },
  ).lean();

export const complete = (id: WorkerJobDocument['_id'], now = new Date()) =>
  WorkerJob.updateOne({ _id: id }, { $set: { status: 'done', finishedAt: now }, $unset: { lockedUntil: 1 } });

export const MAX_ATTEMPTS = 5;

// Back to the queue with exponential backoff and jitter; after the last attempt, `failed`. Returns when it
// runs again (absent when it failed for good), for the log.
export const fail = async (
  job: Pick<WorkerJobDocument, '_id' | 'attempts' | 'maxAttempts'>,
  error: unknown,
  now = new Date(),
): Promise<{ retryAt?: Date }> => {
  const message = error instanceof Error ? error.message : String(error);
  if (job.attempts >= (job.maxAttempts ?? MAX_ATTEMPTS)) {
    await WorkerJob.updateOne({ _id: job._id }, { $set: { status: 'failed', error: message, finishedAt: now } });
    return {};
  }
  const delay = Math.min(30 * 60_000, 2 ** job.attempts * 30_000) * (0.5 + Math.random());
  const retryAt = new Date(now.getTime() + delay);
  await WorkerJob.updateOne(
    { _id: job._id },
    { $set: { status: 'queued', error: message, runAt: retryAt }, $unset: { lockedUntil: 1 } },
  );
  return { retryAt };
};

// Runs one claimed job with its handler; an unknown kind fails for good.
export const runOne = async (
  handlers: Record<string, JobHandler>,
  instance: string,
  leaseMs: number,
  now = new Date(),
  scope: JobScope = {},
): Promise<boolean> => {
  const job = await claim(instance, leaseMs, now, scope);
  if (!job) return false;
  const handler: JobHandler | undefined = handlers[job.kind];
  const startedAt = Date.now();
  // Which job and which attempt (the `dedupeKey` of a court batch names the day, the court and the batch).
  const context = {
    kind: job.kind,
    dedupeKey: job.dedupeKey,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts ?? MAX_ATTEMPTS,
    queuedForMs: now.getTime() - new Date(job.createdAt ?? now).getTime(),
  };
  // A long job (the DJEN reading takes hours) renews its lease while it runs; a dead worker stops renewing.
  const renew = setInterval(
    () =>
      void WorkerJob.updateOne(
        { _id: job._id, lockedBy: instance, status: 'running' },
        { $set: { lockedUntil: new Date(Date.now() + leaseMs) } },
      ).catch(() => undefined),
    leaseMs / 2,
  );
  try {
    if (!handler) throw new Error(`job desconhecido: ${job.kind}`);
    await handler(job.payload ?? {}, now);
    clearInterval(renew);
    await complete(job._id);
    console.log(JSON.stringify({ event: 'worker.job_done', ...context, durationMs: Date.now() - startedAt }));
  } catch (e) {
    clearInterval(renew);
    const { retryAt } = await fail(handler === undefined ? { ...job, maxAttempts: job.attempts } : job, e);
    console.error(
      JSON.stringify({
        event: 'worker.job_failed',
        ...context,
        durationMs: Date.now() - startedAt,
        errorName: e instanceof Error ? e.constructor.name : undefined,
        message: e instanceof Error ? e.message : String(e),
        retryAt: retryAt?.toISOString(),
        final: !retryAt,
      }),
    );
  }
  return true;
};
