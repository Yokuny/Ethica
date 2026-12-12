import { type CalendarLinkStatus, type ExternalCalendarItem, externalCalendarItems } from '@fielddesk/contracts';
import {
  CalendarLink,
  type CalendarLinkDocument,
  type CalendarLinkSentEvent,
  dateInDisplayTz,
  decrypt,
  enqueueWorkerJob,
  isTenantOpen,
  listExternalCalendarInput,
  sha256,
  Tenant,
  User,
} from '@fielddesk/db';
import {
  GoogleAuthError,
  type GoogleCalendarClient,
  type GoogleCalendarEvent,
  GoogleError,
  GoogleNotFoundError,
} from '@fielddesk/google-calendar';

// The "Field Desk" calendar in the Google of each linked person (GAG-02, AD-373): the job compares what should be
// there (the agenda of the office, the same set of the iCal feed) with `sent`, what was already sent, and writes only
// the difference. Design of google-agenda, section 6.

export type CalendarLinkDeps = { google?: GoogleCalendarClient; secretKey?: string; appUrl: string };

const LOCK_MS = 10 * 60_000;
const CALENDAR_NAME = 'Field Desk';
const TIME_ZONE = 'America/Sao_Paulo';
const LIVE: CalendarLinkStatus[] = ['active', 'disconnected'];

type Link = Pick<
  CalendarLinkDocument,
  '_id' | 'Tenant' | 'User' | 'googleSub' | 'refreshToken' | 'calendarId' | 'status' | 'sent' | 'pendingSince'
>;

const nextDay = (day: string): string => {
  const date = new Date(`${day}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

// The body sent to Google. The link opens the item on the agenda: an appointment by its id on its day, a deadline on
// its day (the agenda has no parameter that opens a deadline).
const toEvent = (item: ExternalCalendarItem, appUrl: string): GoogleCalendarEvent => {
  const search =
    item.kind === 'appointment' ? `date=${dateInDisplayTz(item.start)}&appointmentId=${item.id}` : `date=${item.day}`;
  const base = {
    id: item.key,
    summary: item.title,
    description: `${item.description}\n\nAltere no Field Desk: ${appUrl}/agenda?${search}`,
    ...(item.location ? { location: item.location } : {}),
    reminders: { useDefault: true },
  };
  return item.kind === 'appointment'
    ? {
        ...base,
        start: { dateTime: item.start.toISOString(), timeZone: TIME_ZONE },
        end: { dateTime: item.end.toISOString(), timeZone: TIME_ZONE },
      }
    : { ...base, start: { date: item.day }, end: { date: nextDay(item.day) }, transparency: 'transparent' };
};

// Another sending of the link, in the bucket of 10 s of now (the same key the api uses).
const enqueueSync = (linkId: string, at = new Date()) => {
  const bucketEnd = Math.floor(at.getTime() / 10_000) * 10_000 + 10_000;
  return enqueueWorkerJob(
    'calendar_link_sync',
    { linkId },
    { dedupeKey: `calendar_link_sync:${linkId}:${bucketEnd}`, runAt: new Date(bucketEnd), priority: 1 },
  );
};

// Unlink: deletes the calendar, revokes the credential and the document goes. A credential already invalid only
// deletes the document. No revoking while another live link has the same Google account: revoking drops the whole
// authorization of that account for the Field Desk.
const cleanup = async (google: GoogleCalendarClient, secretKey: string, link: Link): Promise<string> => {
  const refreshToken = decrypt(link.refreshToken, secretKey);
  const accessToken = await google.refreshAccessToken(refreshToken).catch((e: unknown) => {
    if (e instanceof GoogleAuthError) return undefined;
    throw e;
  });
  if (accessToken) {
    if (link.calendarId) await google.deleteCalendar(accessToken, link.calendarId);
    const shared = await CalendarLink.exists({
      _id: { $ne: link._id },
      googleSub: link.googleSub,
      status: { $in: LIVE },
    });
    if (!shared) {
      await google.revoke(refreshToken).catch((e: unknown) => {
        if (!(e instanceof GoogleError)) throw e;
      });
    }
  }
  await CalendarLink.deleteOne({ _id: link._id });
  return 'unlinked';
};

// Google took the permission back or the calendar is gone (GAG-03 AC-05). A calendar deleted there is forgotten, so
// the next link of the same account creates a new one.
const disconnect = (link: Link, calendarGone: boolean) =>
  CalendarLink.updateOne(
    { _id: link._id },
    calendarGone
      ? { $set: { status: 'disconnected', sent: {} }, $unset: { calendarId: 1 } }
      : { $set: { status: 'disconnected' } },
  );

// Finished: clears `pendingSince` only if it is still the value read at the start; a change written during the
// sending (or the link marked to unlink) asks for another sending.
const finish = async (link: Link, now: Date): Promise<void> => {
  const { matchedCount } = await CalendarLink.updateOne(
    {
      _id: link._id,
      status: 'active',
      pendingSince: link.pendingSince ?? { $exists: false },
    },
    { $set: { lastSyncAt: now }, $unset: { pendingSince: 1 } },
  );
  if (matchedCount > 0) return;
  await CalendarLink.updateOne({ _id: link._id }, { $set: { lastSyncAt: now } });
  await enqueueSync(link._id.toString());
};

const syncLink = async (deps: Required<CalendarLinkDeps>, link: Link, now: Date): Promise<string> => {
  if (link.status === 'unlinking') return cleanup(deps.google, deps.secretKey, link);
  if (link.status === 'disconnected') return 'disconnected';
  const user = await User.findById(link.User).select('active role').lean();
  if (!user?.active || user.role.length === 0) return cleanup(deps.google, deps.secretKey, link);
  const tenant = await Tenant.findById(link.Tenant).select('status accessUntil').lean();
  if (!tenant || !isTenantOpen(tenant, now)) return 'closed';

  const items = externalCalendarItems(await listExternalCalendarInput(link.Tenant.toString(), now));
  const desired = items.map((item) => {
    const event = toEvent(item, deps.appUrl);
    return { event, hash: sha256(JSON.stringify(event)) };
  });
  const sent: Record<string, CalendarLinkSentEvent> = link.sent ?? {};
  const changed = (known: Record<string, CalendarLinkSentEvent>) =>
    desired.filter(({ event, hash }) => known[event.id]?.hash !== hash);
  const keys = new Set(desired.map(({ event }) => event.id));
  const removed = Object.keys(sent).filter((id) => !keys.has(id));
  if (link.calendarId && changed(sent).length === 0 && removed.length === 0) {
    await finish(link, now);
    return 'unchanged';
  }

  const { google } = deps;
  try {
    const accessToken = await google.refreshAccessToken(decrypt(link.refreshToken, deps.secretKey));
    let calendarId = link.calendarId;
    let known = sent;
    if (!calendarId) {
      calendarId = await google.createCalendar(accessToken, { summary: CALENDAR_NAME, timeZone: TIME_ZONE });
      await CalendarLink.updateOne({ _id: link._id }, { $set: { calendarId, sent: {} } });
      known = {};
    }
    // Each item is recorded as soon as Google answers: a retry after a failure does not send it again (GAG-02 AC-03).
    for (const { event, hash } of changed(known)) {
      const { htmlLink } = await google.upsertEvent(accessToken, calendarId, event, event.id in known);
      await CalendarLink.updateOne({ _id: link._id }, { $set: { [`sent.${event.id}`]: { hash, htmlLink } } });
    }
    for (const id of link.calendarId ? removed : []) {
      await google.deleteEvent(accessToken, calendarId, id);
      await CalendarLink.updateOne({ _id: link._id }, { $unset: { [`sent.${id}`]: 1 } });
    }
  } catch (e) {
    if (e instanceof GoogleAuthError || e instanceof GoogleNotFoundError) {
      await disconnect(link, e instanceof GoogleNotFoundError);
      return 'disconnected';
    }
    throw e;
  }
  await finish(link, now);
  return 'synced';
};

// `calendar_link_sync`: one sending per link at a time (`lockedUntil`); a busy link ends, the one running sends the
// rest. Without the Google client or the key, nothing.
export const syncCalendarLink = async (deps: CalendarLinkDeps, linkId: string, now: Date): Promise<string> => {
  const { google, secretKey } = deps;
  if (!google || !secretKey) return 'not_configured';
  const link = await CalendarLink.findOneAndUpdate(
    { _id: linkId, lockedUntil: { $not: { $gt: now } } },
    { $set: { lockedUntil: new Date(now.getTime() + LOCK_MS) } },
    { returnDocument: 'after' },
  ).lean();
  if (!link) return (await CalendarLink.exists({ _id: linkId })) ? 'busy' : 'missing';
  try {
    return await syncLink({ ...deps, google, secretKey }, link, now);
  } finally {
    await CalendarLink.updateOne({ _id: link._id }, { $unset: { lockedUntil: 1 } });
  }
};

// `calendar_link_sweep`, every hour: one sending for each link active or to unlink. Covers a sending out of attempts,
// the window of dates that moved, text changed outside the agenda, a person deactivated and a cleanup that failed.
export const sweepCalendarLinks = async (deps: CalendarLinkDeps): Promise<{ enqueued: number }> => {
  if (!deps.google || !deps.secretKey) return { enqueued: 0 };
  const links = await CalendarLink.find({ status: { $in: ['active', 'unlinking'] } })
    .select('_id')
    .lean();
  let enqueued = 0;
  for (const link of links) if (await enqueueSync(link._id.toString())) enqueued += 1;
  return { enqueued };
};
