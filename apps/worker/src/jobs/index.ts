import { type DatajudClient, lookupEgressIp } from '@fielddesk/datajud';
import type { TrackedCase } from '@fielddesk/db';
import type { DjenClient } from '@fielddesk/djen';
import type { GoogleCalendarClient } from '@fielddesk/google-calendar';
import type { MailProvider } from '@fielddesk/mail';
import type { PushSender } from '../push.js';
import type { JobHandler } from '../queue/queue.js';
import { sweepCalendarLinks, syncCalendarLink } from './calendar-link.js';
import { enqueueCourtRefresh, runCourtBatch } from './court-refresh.js';
import { readCasePublications } from './djen-cases.js';
import { planDjenRead, readDjenCourt } from './djen-read.js';
import { sendDjenTerms } from './djen-terms.js';
import { sendDigest } from './email-digest.js';
import { sendImmediate } from './email-immediate.js';
import { sweepReminders } from './reminders-sweep.js';
import { expireSuggestions } from './suggestions-expire.js';

// Job kinds of the worker (central-notificacoes design, section 7).
export const buildHandlers = (deps: {
  mail: MailProvider;
  appUrl: string;
  termsInbox?: string;
  datajud?: DatajudClient;
  djen: DjenClient;
  push?: PushSender;
  google?: GoogleCalendarClient;
  secretKey?: string;
}): Record<string, JobHandler> => ({
  reminders_sweep: async (_payload, now) => {
    console.log(JSON.stringify({ event: 'worker.reminders_sweep', ...(await sweepReminders(now)) }));
  },
  email_digest: async (_payload, now) => {
    console.log(JSON.stringify({ event: 'worker.email_digest', ...(await sendDigest(deps, now)) }));
  },
  email_immediate: async (payload, now) => {
    const result = await sendImmediate(deps, String(payload.notificationId), now);
    console.log(JSON.stringify({ event: 'worker.email_immediate', ...result }));
  },
  suggestions_expire: async (_payload, now) => {
    console.log(JSON.stringify({ event: 'worker.suggestions_expire', ...(await expireSuggestions(now)) }));
  },
  // Without the Datajud key the tracking in court stays off (the jobs end without doing anything).
  court_refresh: async (_payload, now) => {
    if (!deps.datajud) return;
    // The public IP of the day goes with the run (AD-287): it shows whether the 429 follows the address.
    const [result, ip] = await Promise.all([enqueueCourtRefresh(now), lookupEgressIp()]);
    console.log(JSON.stringify({ event: 'worker.court_refresh', ip, ...result }));
  },
  court_refresh_batch: async (payload, now) => {
    if (!deps.datajud) return;
    await runCourtBatch(deps.datajud, payload as { court: string; day: string; cases: TrackedCase[] }, now);
  },
  // The DJEN reading (AD-323): the plan of the day at 04:00, then one job per court and day.
  djen_read: async (_payload, now) => {
    console.log(JSON.stringify({ event: 'worker.djen_read', ...(await planDjenRead(now)) }));
  },
  djen_read_cases: async (_payload, now) => {
    const result = await readCasePublications(deps.djen, now);
    console.log(JSON.stringify({ event: 'worker.djen_read_cases', ...result }));
  },
  djen_terms: async (_payload, now) => {
    console.log(JSON.stringify({ event: 'worker.djen_terms', ...(await sendDjenTerms(deps, now)) }));
  },
  djen_read_court: async (payload, now) => {
    const target = payload as { court: string; day: string };
    const result = await readDjenCourt({ djen: deps.djen }, target, now);
    console.log(JSON.stringify({ event: 'worker.djen_read_court', day: target.day, ...result }));
  },
  // Google Calendar link (AD-373): without the client or the key the jobs end without doing anything.
  calendar_link_sync: async (payload, now) => {
    const result = await syncCalendarLink(deps, String(payload.linkId), now);
    console.log(JSON.stringify({ event: 'worker.calendar_link_sync', linkId: payload.linkId, result }));
  },
  calendar_link_sweep: async () => {
    console.log(JSON.stringify({ event: 'worker.calendar_link_sweep', ...(await sweepCalendarLinks(deps)) }));
  },
});
