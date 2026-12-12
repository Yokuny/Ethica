import type { CalendarLinkStatus } from '@fielddesk/contracts';
import { CalendarLink, type CalendarLinkDocument, tenantScoped } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type { CalendarLinkRecord, CalendarLinkWrite } from './calendar-link.schema.js';

// Live = the person's link; `unlinking` ones wait for the worker cleanup and count as no link.
const LIVE: CalendarLinkStatus[] = ['active', 'disconnected'];
const FIELDS = 'googleSub googleEmail status lastSyncAt pendingSince';

const toRecord = (
  doc: Pick<CalendarLinkDocument, '_id' | 'googleSub' | 'googleEmail' | 'status' | 'lastSyncAt' | 'pendingSince'>,
): CalendarLinkRecord => ({
  id: doc._id.toString(),
  googleSub: doc.googleSub,
  googleEmail: doc.googleEmail,
  status: doc.status,
  lastSyncAt: doc.lastSyncAt,
  pendingSince: doc.pendingSince,
});

export const findLive = async (tenantId: string, userId: string): Promise<CalendarLinkRecord | null> =>
  withDbTiming('calendarLink.findLive', async () => {
    const doc = await CalendarLink.findOne(tenantScoped({ Tenant: tenantId, User: userId, status: { $in: LIVE } }))
      .select(FIELDS)
      .lean();
    return doc ? toRecord(doc) : null;
  });

// Link of the item in Google, from what was already sent (`eventId` only has `a`–`v` and `0`–`9`).
export const findEventLink = async (tenantId: string, userId: string, eventId: string): Promise<string | undefined> =>
  withDbTiming('calendarLink.findEventLink', async () => {
    const doc = await CalendarLink.findOne(tenantScoped({ Tenant: tenantId, User: userId, status: 'active' as const }))
      .select(`sent.${eventId}`)
      .lean();
    return doc?.sent?.[eventId]?.htmlLink;
  });

export const createLink = async (tenantId: string, userId: string, data: CalendarLinkWrite): Promise<string> =>
  withDbTiming('calendarLink.createLink', async () => {
    const doc = await CalendarLink.create({ ...data, Tenant: tenantId, User: userId, status: 'active' });
    return doc._id.toString();
  });

// Same Google account linked again: new credential, keeps calendarId and `sent`.
export const renewLink = async (tenantId: string, id: string, data: Omit<CalendarLinkWrite, 'googleSub'>) =>
  withDbTiming('calendarLink.renewLink', () =>
    CalendarLink.updateOne(tenantScoped({ Tenant: tenantId, _id: id }), { $set: { ...data, status: 'active' } }),
  );

export const markUnlinking = async (tenantId: string, id: string) =>
  withDbTiming('calendarLink.markUnlinking', () =>
    CalendarLink.updateOne(tenantScoped({ Tenant: tenantId, _id: id }), { $set: { status: 'unlinking' } }),
  );

export const listActiveIds = async (tenantId: string): Promise<string[]> =>
  withDbTiming('calendarLink.listActiveIds', async () => {
    const docs = await CalendarLink.find(tenantScoped({ Tenant: tenantId, status: 'active' as const }))
      .select('_id')
      .lean();
    return docs.map((doc) => doc._id.toString());
  });

export const markPending = async (tenantId: string, ids: string[], now: Date) =>
  withDbTiming('calendarLink.markPending', () =>
    CalendarLink.updateMany(tenantScoped({ Tenant: tenantId, _id: { $in: ids } }), { $set: { pendingSince: now } }),
  );
