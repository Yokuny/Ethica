import { WorkerJob } from './models/worker-job.model.js';

// Enqueues a worker job (AD-267): the api enqueues too since the Google Calendar link (AD-373), so it lives here.

const isDuplicateKey = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 11000;

// Enqueues once per `dedupeKey`; a key already used returns false.
export const enqueueWorkerJob = async (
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
