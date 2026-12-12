// Google Calendar API v3 and Google OAuth 2.0 with plain `fetch` (design of google-agenda, section 4; AD-374).
// Messages carry only the operation, the status and the reason: never a token, a code or the client secret.

export class GoogleAuthError extends Error {}
export class GoogleNotFoundError extends Error {}
export class GoogleRetryableError extends Error {}
export class GoogleError extends Error {}

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const CALENDAR_URL = 'https://www.googleapis.com/calendar/v3';
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
const SCOPES = `${CALENDAR_SCOPE} openid email`;

export const GOOGLE_TIMEOUT_MS = 15_000;

type EventTime = { dateTime: string; timeZone?: string } | { date: string };

// The event the worker sends; the client adds `status: 'confirmed'` (a PUT on a deleted id restores it).
export type GoogleCalendarEvent = {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: EventTime;
  end: EventTime;
  transparency?: 'opaque' | 'transparent';
  reminders?: { useDefault: boolean };
};

export type GoogleCalendarClient = {
  authorizationUrl: (input: { redirectUri: string; state: string }) => string;
  exchangeCode: (input: { code: string; redirectUri: string }) => Promise<{
    refreshToken: string;
    sub: string;
    email: string;
  }>;
  refreshAccessToken: (refreshToken: string) => Promise<string>;
  revoke: (refreshToken: string) => Promise<void>;
  createCalendar: (accessToken: string, input: { summary: string; timeZone: string }) => Promise<string>;
  deleteCalendar: (accessToken: string, calendarId: string) => Promise<void>;
  upsertEvent: (
    accessToken: string,
    calendarId: string,
    event: GoogleCalendarEvent,
    known: boolean,
  ) => Promise<{ htmlLink: string }>;
  deleteEvent: (accessToken: string, calendarId: string, eventId: string) => Promise<void>;
};

type TokenAnswer = { access_token?: string; refresh_token?: string; id_token?: string; scope?: string };
type ErrorBody = { error?: string | { errors?: { reason?: string }[] } };

const RATE_LIMIT_REASONS = ['rateLimitExceeded', 'userRateLimitExceeded'];

const reasonOf = (body: ErrorBody): string | undefined =>
  typeof body.error === 'string' ? body.error : body.error?.errors?.[0]?.reason;

// Turns a failed answer into the error class of the package. 404 is left to each caller (upsert falls back).
const failure = async (operation: string, response: Response): Promise<Error> => {
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const reason = reasonOf(body);
  const message = `Google ${operation}: ${response.status}${reason ? ` ${reason}` : ''}`;
  if (reason === 'invalid_grant') return new GoogleAuthError(message);
  if (response.status === 429 || response.status >= 500) return new GoogleRetryableError(message);
  if (response.status === 403 && reason && RATE_LIMIT_REASONS.includes(reason)) {
    return new GoogleRetryableError(message);
  }
  return new GoogleError(message);
};

// A body Google sent garbled: retried, and the parse error (which quotes the body, tokens included) never leaves.
const read = async <T>(operation: string, response: Response): Promise<T> => {
  try {
    return (await response.json()) as T;
  } catch {
    throw new GoogleRetryableError(`Google ${operation}: resposta ilegível`);
  }
};

// The `id_token` came straight from the token endpoint over TLS: decoding is enough, no signature check.
const idTokenClaims = (idToken: string): { sub?: string; email?: string } => {
  try {
    return JSON.parse(Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8'));
  } catch {
    return {};
  }
};

export const createGoogleCalendarClient = (options: {
  clientId: string;
  clientSecret: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): GoogleCalendarClient => {
  const fetchImpl = options.fetch ?? fetch;

  const call = async (operation: string, url: string, init: RequestInit): Promise<Response> => {
    try {
      return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(options.timeoutMs ?? GOOGLE_TIMEOUT_MS) });
    } catch (e) {
      throw new GoogleRetryableError(`Google ${operation}: ${e instanceof Error ? e.name : 'falha de rede'}`);
    }
  };

  const form = (operation: string, url: string, params: Record<string, string>) =>
    call(operation, url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });

  const token = async (operation: string, params: Record<string, string>): Promise<TokenAnswer> => {
    const response = await form(operation, TOKEN_URL, {
      ...params,
      client_id: options.clientId,
      client_secret: options.clientSecret,
    });
    if (!response.ok) throw await failure(operation, response);
    return read<TokenAnswer>(operation, response);
  };

  const calendar = (operation: string, accessToken: string, path: string, method: string, body?: object) =>
    call(operation, `${CALENDAR_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

  const eventsPath = (calendarId: string) => `/calendars/${encodeURIComponent(calendarId)}/events`;

  return {
    authorizationUrl: ({ redirectUri, state }) =>
      `${AUTH_URL}?${new URLSearchParams({
        client_id: options.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        state,
      })}`,

    exchangeCode: async ({ code, redirectUri }) => {
      const answer = await token('exchange', {
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      });
      if (!answer.refresh_token) throw new GoogleError('Google exchange: sem refresh_token');
      // The person may uncheck the calendar on the consent screen: no link without it.
      if (!answer.scope?.split(' ').includes(CALENDAR_SCOPE))
        throw new GoogleError('Google exchange: sem o calendário');
      const { sub, email } = idTokenClaims(answer.id_token ?? '');
      if (!sub || !email) throw new GoogleError('Google exchange: id_token sem sub ou email');
      return { refreshToken: answer.refresh_token, sub, email };
    },

    refreshAccessToken: async (refreshToken) => {
      const answer = await token('refresh', { grant_type: 'refresh_token', refresh_token: refreshToken });
      if (!answer.access_token) throw new GoogleError('Google refresh: sem access_token');
      return answer.access_token;
    },

    revoke: async (refreshToken) => {
      const response = await form('revoke', REVOKE_URL, { token: refreshToken });
      if (!response.ok) throw await failure('revoke', response);
    },

    createCalendar: async (accessToken, { summary, timeZone }) => {
      const response = await calendar('createCalendar', accessToken, '/calendars', 'POST', { summary, timeZone });
      if (!response.ok) throw await failure('createCalendar', response);
      return (await read<{ id: string }>('createCalendar', response)).id;
    },

    // A calendar already gone counts as deleted (design, section 6: cleanup).
    deleteCalendar: async (accessToken, calendarId) => {
      const response = await calendar(
        'deleteCalendar',
        accessToken,
        `/calendars/${encodeURIComponent(calendarId)}`,
        'DELETE',
      );
      if (!response.ok && response.status !== 404 && response.status !== 410) {
        throw await failure('deleteCalendar', response);
      }
    },

    // Known id: PUT, and 404 falls back to POST. New id: POST, and 409 (id already used, maybe deleted) falls back
    // to PUT. A 404 on the POST means the calendar no longer exists.
    upsertEvent: async (accessToken, calendarId, event, known) => {
      const body = { ...event, status: 'confirmed' };
      const put = () =>
        calendar('updateEvent', accessToken, `${eventsPath(calendarId)}/${encodeURIComponent(event.id)}`, 'PUT', body);
      const post = () => calendar('insertEvent', accessToken, eventsPath(calendarId), 'POST', body);
      let response = await (known ? put() : post());
      if (known && response.status === 404) response = await post();
      else if (!known && response.status === 409) response = await put();
      if (response.status === 404) throw new GoogleNotFoundError('Google upsertEvent: calendário inexistente');
      if (!response.ok) throw await failure('upsertEvent', response);
      return { htmlLink: (await read<{ htmlLink: string }>('upsertEvent', response)).htmlLink };
    },

    // 404 and 410 (already deleted) count as done.
    deleteEvent: async (accessToken, calendarId, eventId) => {
      const response = await calendar(
        'deleteEvent',
        accessToken,
        `${eventsPath(calendarId)}/${encodeURIComponent(eventId)}`,
        'DELETE',
      );
      if (!response.ok && response.status !== 404 && response.status !== 410) {
        throw await failure('deleteEvent', response);
      }
    },
  };
};
