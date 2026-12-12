import { describe, expect, it } from 'vitest';
import { useTestDb } from '../tests/helpers/db.helper.js';
import { WorkerJob } from './models/worker-job.model.js';
import { enqueueWorkerJob } from './workerQueue.js';

describe('enqueueWorkerJob (AD-267)', () => {
  useTestDb();

  it('a dedupeKey already used is not enqueued again and returns false', async () => {
    await WorkerJob.init();

    expect(await enqueueWorkerJob('email_digest', {}, { dedupeKey: 'email_digest:2026-11-22T07' })).toBe(true);
    expect(await enqueueWorkerJob('email_digest', {}, { dedupeKey: 'email_digest:2026-11-22T07' })).toBe(false);
    expect(await WorkerJob.countDocuments({})).toBe(1);
  });

  it('keeps priority 10 when none is given', async () => {
    await enqueueWorkerJob('reminders_sweep');

    expect(await WorkerJob.findOne({ kind: 'reminders_sweep' }).lean()).toMatchObject({
      priority: 10,
      status: 'queued',
    });
  });
});
