import { dateInDisplayTz, enqueueWorkerJob, timeInDisplayTz } from '@fielddesk/db';
import { isoWeek } from './jobs/format.js';

// The scheduler only enqueues (worker plan, section 5): one job per kind and hour, by `dedupeKey`, so a
// restart or two replicas never run the same hour twice. Hours in America/Sao_Paulo (AD-036).
export const DIGEST_FROM_HOUR = 7;
// The Datajud refresh once a day, early (its delay is T+1 to T+7, more often gains nothing). From 05:00: before it
// the search queue of the CNJ cluster stayed full and only the attempt near 05:00 passed (logs of 24 and 25/11,
// AD-303).
export const COURT_REFRESH_FROM_HOUR = 5;
// The DJEN reading (AD-323) of the day before, from 04:00, after the others in the queue.
export const DJEN_READ_FROM_HOUR = 4;

// The weekly review of new terms, Monday from 08:00 (the Field Desk team's inbox).
export const DJEN_TERMS_FROM_HOUR = 8;

export const scheduleTick = async (now: Date = new Date()): Promise<string[]> => {
  const day = dateInDisplayTz(now);
  const hour = Number(timeInDisplayTz(now).slice(0, 2));
  const window = `${day}T${String(hour).padStart(2, '0')}`;
  const enqueued: string[] = [];
  // The sweep comes first (lower priority number); the digest from 07:00 on, every hour, sends only to
  // whoever has not received the day's one yet (AD-147).
  if (await enqueueWorkerJob('reminders_sweep', {}, { dedupeKey: `reminders_sweep:${window}`, priority: 10 })) {
    enqueued.push('reminders_sweep');
  }
  // The Google Calendar links (AD-373): every hour, catches what the sendings after each change missed.
  if (await enqueueWorkerJob('calendar_link_sweep', {}, { dedupeKey: `calendar_link_sweep:${window}`, priority: 10 })) {
    enqueued.push('calendar_link_sweep');
  }
  if (
    hour >= DIGEST_FROM_HOUR &&
    (await enqueueWorkerJob('email_digest', {}, { dedupeKey: `email_digest:${window}`, priority: 20 }))
  ) {
    enqueued.push('email_digest');
  }
  if (
    hour >= COURT_REFRESH_FROM_HOUR &&
    (await enqueueWorkerJob('court_refresh', {}, { dedupeKey: `court_refresh:${day}`, priority: 30 }))
  ) {
    enqueued.push('court_refresh');
  }
  if (await enqueueWorkerJob('suggestions_expire', {}, { dedupeKey: `suggestions_expire:${day}`, priority: 30 })) {
    enqueued.push('suggestions_expire');
  }
  if (
    hour >= DJEN_READ_FROM_HOUR &&
    (await enqueueWorkerJob('djen_read', {}, { dedupeKey: `djen_read:${day}`, priority: 40 }))
  ) {
    enqueued.push('djen_read');
  }
  // The publications of the tracked cases (AD-360), one quick job a day, before the courts of the prospecting.
  if (
    hour >= DJEN_READ_FROM_HOUR &&
    (await enqueueWorkerJob('djen_read_cases', {}, { dedupeKey: `djen_read_cases:${day}`, priority: 45 }))
  ) {
    enqueued.push('djen_read_cases');
  }
  const monday = new Date(`${day}T00:00:00.000Z`).getUTCDay() === 1;
  if (
    monday &&
    hour >= DJEN_TERMS_FROM_HOUR &&
    (await enqueueWorkerJob('djen_terms', {}, { dedupeKey: `djen_terms:${isoWeek(day)}`, priority: 50 }))
  ) {
    enqueued.push('djen_terms');
  }
  return enqueued;
};
