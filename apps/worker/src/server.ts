import type { Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createDatajudClient, lookupEgressIp } from '@fielddesk/datajud';
import { connect, disconnect, syncWorkerIndexes, WorkerHeartbeat } from '@fielddesk/db';
import { createDjenClient } from '@fielddesk/djen';
import { createGoogleCalendarClient } from '@fielddesk/google-calendar';
import { createMailProvider } from '@fielddesk/mail';
import { parseEnv } from './config/env.config.js';
import { startHealthServer } from './health.js';
import { buildHandlers } from './jobs/index.js';
import { createPushSender } from './push.js';
import { jobScope, runOne } from './queue/queue.js';
import { scheduleTick } from './scheduler.js';

// Background service (AD-267): env → database → its own indexes → /health and /metrics → heartbeat →
// scheduler → queue. It talks to the api only through the database and never applies a suggestion.
const LEASE_MS = 5 * 60_000;
const HEARTBEAT_MS = 30_000;

const log = (event: string, extra: object = {}) => console.log(JSON.stringify({ event, ...extra }));
const logError = (event: string, e: unknown) =>
  console.error(JSON.stringify({ event, message: e instanceof Error ? e.message : String(e) }));

export const start = async (): Promise<void> => {
  const env = parseEnv(process.env);
  await connect(env.MONGODB_URI);
  await syncWorkerIndexes();
  const datajud = env.DATAJUD_API_KEY
    ? createDatajudClient({
        apiKey: env.DATAJUD_API_KEY,
        baseUrl: env.DATAJUD_BASE_URL,
        minIntervalMs: env.DATAJUD_MIN_INTERVAL_MS,
        instance: env.WORKER_INSTANCE,
      })
    : undefined;
  const push =
    env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
      ? createPushSender({
          publicKey: env.VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
          subject: env.VAPID_SUBJECT ?? env.APP_URL,
        })
      : undefined;
  // The DJEN needs no key; one search at a time, a second apart (its rate limit is undocumented).
  const djen = createDjenClient({ minIntervalMs: 1000 });
  // Google Calendar link (GAG-01): the client and the key only with the three variables; the credential is decrypted
  // only inside the job.
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SECRET_ENC_KEY
      ? createGoogleCalendarClient({ clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET })
      : undefined;
  const handlers = buildHandlers({
    mail: createMailProvider(env),
    appUrl: env.APP_URL,
    termsInbox: env.TERMS_INBOX,
    datajud,
    djen,
    push,
    google,
    secretKey: google ? env.SECRET_ENC_KEY : undefined,
  });
  const beat = () =>
    WorkerHeartbeat.updateOne(
      { instance: env.WORKER_INSTANCE },
      { $set: { beatAt: new Date() } },
      { upsert: true },
    ).catch((e: unknown) => logError('worker.heartbeat_failed', e));
  await beat();
  const server: Server = startHealthServer(Number(env.WORKER_PORT), env.WORKER_INSTANCE);

  let stopping = false;
  const scope = jobScope(env.WORKER_DJEN);
  const timers = [setInterval(beat, HEARTBEAT_MS)];
  // The machine that only reads the DJEN (AD-328) does not schedule: the main worker plans and it takes the queue.
  if (env.WORKER_DJEN !== 'only') {
    const tick = () => void scheduleTick().catch((e) => logError('worker.schedule_failed', e));
    timers.push(setInterval(tick, env.WORKER_SCHEDULER_MS));
    tick();
  }

  // N loops in parallel; each one sleeps while the queue is empty.
  const loop = async () => {
    while (!stopping) {
      const worked = await runOne(handlers, env.WORKER_INSTANCE, LEASE_MS, new Date(), scope).catch((e) => {
        logError('worker.loop_failed', e);
        return false;
      });
      if (!worked) await new Promise((resolve) => setTimeout(resolve, env.WORKER_POLL_MS));
    }
  };
  const loops = Array.from({ length: env.WORKER_CONCURRENCY }, loop);
  // Where it runs (AD-287): region and deployment of the Railway and the public IP, to tell a block by address.
  log('worker.started', {
    instance: env.WORKER_INSTANCE,
    concurrency: env.WORKER_CONCURRENCY,
    djen: env.WORKER_DJEN,
    datajud: Boolean(datajud),
    datajudMinIntervalMs: env.DATAJUD_MIN_INTERVAL_MS,
    region: process.env.RAILWAY_REPLICA_REGION,
    deployment: process.env.RAILWAY_DEPLOYMENT_ID,
    ip: datajud ? await lookupEgressIp() : undefined,
  });

  // SIGTERM: stops claiming, waits for the jobs in progress (a job cut in the middle comes back by the lease).
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    for (const timer of timers) clearInterval(timer);
    await Promise.race([Promise.all(loops), new Promise((resolve) => setTimeout(resolve, 25_000))]);
    server.close();
    await disconnect();
    log('worker.stopped');
    process.exit(0);
  };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
};

const isMainModule = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  start().catch((e) => {
    logError('worker.boot_failed', e);
    process.exit(1);
  });
}
