import { calendarEventId } from '@fielddesk/contracts';
import { encrypt, enqueueWorkerJob, hashToken } from '@fielddesk/db';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.config.js';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as calendarLinkRepository from './calendar-link.repository.js';
import type {
  CalendarEventUrlQuery,
  CalendarLinkCode,
  CalendarLinkProvider,
  CalendarLinkRecord,
  CalendarLinkState,
} from './calendar-link.schema.js';

// Link of the person to their Google Calendar (GAG-01, AD-373). The worker sends; the api links, unlinks and asks
// for a sending on every agenda change.

const STATE_PURPOSE = 'calendar_link';
// One job per link per 10 s bucket (the dedupeKey is unique forever): changes in the same bucket become one job.
const SYNC_BUCKET_MS = 10_000;

const redirectUri = (): string => `${env.CORS_ORIGIN}/agenda/google`;

const configured = (provider: CalendarLinkProvider | undefined): CalendarLinkProvider => {
  if (!provider) throw new CustomError('calendar_link_not_configured', 503);
  return provider;
};

const enqueueSync = (linkId: string, now: Date) => {
  const bucket = Math.floor(now.getTime() / SYNC_BUCKET_MS);
  return enqueueWorkerJob(
    'calendar_link_sync',
    { linkId },
    {
      dedupeKey: `calendar_link_sync:${linkId}:${bucket}`,
      runAt: new Date((bucket + 1) * SYNC_BUCKET_MS),
      priority: 1,
    },
  );
};

const view = (link: CalendarLinkRecord): NonNullable<CalendarLinkState['link']> => ({
  googleEmail: link.googleEmail,
  status: link.status,
  ...(link.lastSyncAt ? { lastSyncAt: link.lastSyncAt.toISOString() } : {}),
  pending: Boolean(link.pendingSince),
});

export const getState = async (
  provider: CalendarLinkProvider | undefined,
  tenantId: string,
  userId: string,
): Promise<CalendarLinkState> => {
  if (!provider) return { available: false };
  const link = await calendarLinkRepository.findLive(tenantId, userId);
  return { available: true, ...(link ? { link: view(link) } : {}) };
};

// The session is identified by the hash of its token (the same `Session.tokenHash`); the state lasts 10 minutes and
// carries `purpose`, so a session token never passes as a state.
export const authorizationUrl = (provider: CalendarLinkProvider | undefined, sessionToken: string): string => {
  const { client } = configured(provider);
  const state = jwt.sign({ purpose: STATE_PURPOSE, session: hashToken(sessionToken) }, env.SESSION_JWT_SECRET, {
    expiresIn: '10m',
  });
  return client.authorizationUrl({ redirectUri: redirectUri(), state });
};

const checkState = (state: string, sessionToken: string): void => {
  try {
    const decoded = jwt.verify(state, env.SESSION_JWT_SECRET);
    if (typeof decoded !== 'string' && decoded.purpose === STATE_PURPOSE && decoded.session === hashToken(sessionToken))
      return;
  } catch {
    // expired or tampered: same answer below
  }
  throw new CustomError('calendar_link_state_invalid', 400);
};

// The code is exchanged once (Google refuses a second time). Same account: renews the credential and keeps the
// calendar; another account: the old link goes to cleanup and a new one starts (design, section 5).
export const link = async (
  provider: CalendarLinkProvider | undefined,
  ctx: { tenantId: string; userId: string; sessionToken: string },
  { code, state }: CalendarLinkCode,
): Promise<CalendarLinkState> => {
  const { client, encKey } = configured(provider);
  checkState(state, ctx.sessionToken);
  let account: Awaited<ReturnType<typeof client.exchangeCode>>;
  try {
    account = await client.exchangeCode({ code, redirectUri: redirectUri() });
  } catch (error) {
    throw new CustomError('calendar_link_failed', 502, error instanceof Error ? error.message : undefined);
  }
  const now = new Date();
  const data = { googleEmail: account.email, refreshToken: encrypt(account.refreshToken, encKey), pendingSince: now };
  const current = await calendarLinkRepository.findLive(ctx.tenantId, ctx.userId);
  let linkId: string;
  if (current?.googleSub === account.sub) {
    await calendarLinkRepository.renewLink(ctx.tenantId, current.id, data);
    linkId = current.id;
  } else {
    // Before creating: one live link per person (unique index).
    if (current) {
      await calendarLinkRepository.markUnlinking(ctx.tenantId, current.id);
      await enqueueSync(current.id, now);
    }
    linkId = await calendarLinkRepository.createLink(ctx.tenantId, ctx.userId, { ...data, googleSub: account.sub });
  }
  await enqueueSync(linkId, now);
  return getState(provider, ctx.tenantId, ctx.userId);
};

// The worker removes the calendar and revokes the credential; the screen already shows no link.
export const unlinkUser = async (tenantId: string, userId: string): Promise<void> => {
  const current = await calendarLinkRepository.findLive(tenantId, userId);
  if (!current) return;
  await calendarLinkRepository.markUnlinking(tenantId, current.id);
  await enqueueSync(current.id, new Date());
};

export const unlink = async (
  provider: CalendarLinkProvider | undefined,
  tenantId: string,
  userId: string,
): Promise<void> => {
  configured(provider);
  await unlinkUser(tenantId, userId);
};

export const eventUrl = async (
  provider: CalendarLinkProvider | undefined,
  tenantId: string,
  userId: string,
  { kind, id }: CalendarEventUrlQuery,
): Promise<{ url?: string }> => {
  configured(provider);
  const url = await calendarLinkRepository.findEventLink(tenantId, userId, calendarEventId(kind, id));
  return url ? { url } : {};
};

// After every agenda change (design, "Quando pedir envio"): marks the active links of the office and enqueues one
// job each. Never throws (GAG-03 AC-04): callers do not await it, and a failure becomes a JSON log.
export const requestSync = async (tenantId: string): Promise<void> => {
  try {
    const ids = await calendarLinkRepository.listActiveIds(tenantId);
    if (!ids.length) return;
    const now = new Date();
    await calendarLinkRepository.markPending(tenantId, ids, now);
    await Promise.all(ids.map((id) => enqueueSync(id, now)));
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'calendar_link.sync_request_failed',
        tenantId,
        message: error instanceof Error ? error.message : String(error),
      }),
    );
  }
};
