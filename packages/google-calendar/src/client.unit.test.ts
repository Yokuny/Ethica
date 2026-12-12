import { describe, expect, it, vi } from 'vitest';
import {
  createGoogleCalendarClient,
  GoogleAuthError,
  type GoogleCalendarEvent,
  GoogleError,
  GoogleNotFoundError,
  GoogleRetryableError,
} from './client.js';

// Fake values only: no call reaches Google.
const SECRET = 'fake-client-secret';
const CODE = 'fake-auth-code';
const REFRESH = 'fake-refresh-token';
const ACCESS = 'fake-access-token';

const idToken = (claims: object) => `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;

type Call = { url: string; method: string; body: string; headers: Record<string, string> };

// Answers in order; records every request.
const fakeFetch = (...answers: (Response | Error)[]) => {
  const calls: Call[] = [];
  const impl = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method ?? 'GET',
      body: String(init.body ?? ''),
      headers: init.headers as Record<string, string>,
    });
    const answer = answers.shift();
    if (!answer || answer instanceof Error) throw answer ?? new Error('sem resposta');
    return answer;
  });
  return { calls, fetch: impl as unknown as typeof fetch };
};

const client = (f: typeof fetch) =>
  createGoogleCalendarClient({ clientId: 'client-id', clientSecret: SECRET, fetch: f });

const event: GoogleCalendarEvent = {
  id: 'appointment0123456789abcdef01234567',
  summary: 'Vistoria',
  start: { dateTime: '2026-12-20T10:00:00-03:00' },
  end: { dateTime: '2026-12-20T11:00:00-03:00' },
  reminders: { useDefault: true },
};
const eventUrl = `https://www.googleapis.com/calendar/v3/calendars/cal%40group.calendar.google.com/events`;
const htmlLink = 'https://www.google.com/calendar/event?eid=x';
const apiError = (status: number, reason: string) =>
  Response.json({ error: { code: status, errors: [{ reason }] } }, { status });

describe('authorizationUrl', () => {
  it('pede código, acesso offline, consentimento e os escopos da AD-374', () => {
    const url = new URL(
      client(fakeFetch().fetch).authorizationUrl({ redirectUri: 'https://app/agenda/google', state: 's1' }),
    );
    expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      redirect_uri: 'https://app/agenda/google',
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/calendar.app.created openid email',
      access_type: 'offline',
      prompt: 'consent',
      state: 's1',
    });
  });
});

const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';

describe('exchangeCode', () => {
  it('troca o código e lê sub e email do id_token', async () => {
    const { calls, fetch } = fakeFetch(
      Response.json({
        access_token: ACCESS,
        refresh_token: REFRESH,
        id_token: idToken({ sub: '123', email: 'a@b.c' }),
        scope: 'openid https://www.googleapis.com/auth/calendar.app.created email',
      }),
    );
    await expect(client(fetch).exchangeCode({ code: CODE, redirectUri: 'https://app/agenda/google' })).resolves.toEqual(
      { refreshToken: REFRESH, sub: '123', email: 'a@b.c' },
    );
    expect(calls[0]?.url).toBe('https://oauth2.googleapis.com/token');
    expect(Object.fromEntries(new URLSearchParams(calls[0]?.body))).toEqual({
      grant_type: 'authorization_code',
      code: CODE,
      redirect_uri: 'https://app/agenda/google',
      client_id: 'client-id',
      client_secret: SECRET,
    });
  });

  it('sem refresh_token na resposta é erro', async () => {
    const { fetch } = fakeFetch(
      Response.json({ access_token: ACCESS, id_token: idToken({ sub: '1', email: 'a@b.c' }) }),
    );
    await expect(client(fetch).exchangeCode({ code: CODE, redirectUri: 'r' })).rejects.toThrow(GoogleError);
  });

  it('id_token sem email é erro', async () => {
    const { fetch } = fakeFetch(
      Response.json({ refresh_token: REFRESH, id_token: idToken({ sub: '1' }), scope: CALENDAR_SCOPE }),
    );
    await expect(client(fetch).exchangeCode({ code: CODE, redirectUri: 'r' })).rejects.toThrow(GoogleError);
  });

  it('sem o escopo do calendário (desmarcado na tela do Google) é erro', async () => {
    const { fetch } = fakeFetch(
      Response.json({ refresh_token: REFRESH, id_token: idToken({ sub: '1', email: 'a@b.c' }), scope: 'openid email' }),
    );
    await expect(client(fetch).exchangeCode({ code: CODE, redirectUri: 'r' })).rejects.toThrow(GoogleError);
  });

  it('resposta ilegível é GoogleRetryableError, sem o corpo na mensagem', async () => {
    const { fetch } = fakeFetch(new Response(`{"refresh_token":"${REFRESH}"`, { status: 200 }));
    const error = await client(fetch)
      .exchangeCode({ code: CODE, redirectUri: 'r' })
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(GoogleRetryableError);
    expect((error as Error).message).not.toContain(REFRESH);
  });

  it('código recusado (invalid_grant) é GoogleAuthError, sem o código nem o segredo na mensagem', async () => {
    const { fetch } = fakeFetch(Response.json({ error: 'invalid_grant' }, { status: 400 }));
    const error = await client(fetch)
      .exchangeCode({ code: CODE, redirectUri: 'r' })
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(GoogleAuthError);
    expect((error as Error).message).not.toMatch(new RegExp(`${CODE}|${SECRET}`));
  });
});

describe('refreshAccessToken e revoke', () => {
  it('renova o token de acesso', async () => {
    const { calls, fetch } = fakeFetch(Response.json({ access_token: ACCESS }));
    await expect(client(fetch).refreshAccessToken(REFRESH)).resolves.toBe(ACCESS);
    expect(new URLSearchParams(calls[0]?.body).get('grant_type')).toBe('refresh_token');
  });

  it('permissão tirada (invalid_grant) é GoogleAuthError sem o token na mensagem', async () => {
    const { fetch } = fakeFetch(Response.json({ error: 'invalid_grant' }, { status: 400 }));
    const error = await client(fetch)
      .refreshAccessToken(REFRESH)
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(GoogleAuthError);
    expect((error as Error).message).not.toContain(REFRESH);
  });

  it('revoga com o token no corpo, nunca na URL', async () => {
    const { calls, fetch } = fakeFetch(new Response(null, { status: 200 }));
    await client(fetch).revoke(REFRESH);
    expect(calls[0]?.url).toBe('https://oauth2.googleapis.com/revoke');
    expect(new URLSearchParams(calls[0]?.body).get('token')).toBe(REFRESH);
  });
});

describe('calendário', () => {
  it('cria o calendário e devolve o id', async () => {
    const { calls, fetch } = fakeFetch(Response.json({ id: 'cal@group.calendar.google.com' }));
    await expect(
      client(fetch).createCalendar(ACCESS, { summary: 'Field Desk', timeZone: 'America/Sao_Paulo' }),
    ).resolves.toBe('cal@group.calendar.google.com');
    expect(calls[0]).toMatchObject({ url: 'https://www.googleapis.com/calendar/v3/calendars', method: 'POST' });
    expect(calls[0]?.headers.Authorization).toBe(`Bearer ${ACCESS}`);
  });

  it('apagar calendário que já não existe conta como feito', async () => {
    const { fetch } = fakeFetch(apiError(404, 'notFound'));
    await expect(client(fetch).deleteCalendar(ACCESS, 'cal@group.calendar.google.com')).resolves.toBeUndefined();
  });
});

describe('upsertEvent', () => {
  it('conhecido: PUT com status confirmed', async () => {
    const { calls, fetch } = fakeFetch(Response.json({ htmlLink }));
    await expect(client(fetch).upsertEvent(ACCESS, 'cal@group.calendar.google.com', event, true)).resolves.toEqual({
      htmlLink,
    });
    expect(calls.map((call) => [call.method, call.url])).toEqual([['PUT', `${eventUrl}/${event.id}`]]);
    expect(JSON.parse(calls[0]?.body ?? '{}')).toMatchObject({ id: event.id, status: 'confirmed' });
  });

  it('conhecido que sumiu (404): cai para POST', async () => {
    const { calls, fetch } = fakeFetch(apiError(404, 'notFound'), Response.json({ htmlLink }));
    await client(fetch).upsertEvent(ACCESS, 'cal@group.calendar.google.com', event, true);
    expect(calls.map((call) => call.method)).toEqual(['PUT', 'POST']);
  });

  it('novo: POST com status confirmed', async () => {
    const { calls, fetch } = fakeFetch(Response.json({ htmlLink }));
    await client(fetch).upsertEvent(ACCESS, 'cal@group.calendar.google.com', event, false);
    expect(calls.map((call) => [call.method, call.url])).toEqual([['POST', eventUrl]]);
    expect(JSON.parse(calls[0]?.body ?? '{}').status).toBe('confirmed');
  });

  it('novo com id já usado (409): cai para PUT', async () => {
    const { calls, fetch } = fakeFetch(apiError(409, 'duplicate'), Response.json({ htmlLink }));
    await expect(client(fetch).upsertEvent(ACCESS, 'cal@group.calendar.google.com', event, false)).resolves.toEqual({
      htmlLink,
    });
    expect(calls.map((call) => call.method)).toEqual(['POST', 'PUT']);
  });

  it('404 no POST é calendário inexistente', async () => {
    const { fetch } = fakeFetch(apiError(404, 'notFound'));
    await expect(client(fetch).upsertEvent(ACCESS, 'cal@group.calendar.google.com', event, false)).rejects.toThrow(
      GoogleNotFoundError,
    );
  });
});

describe('deleteEvent', () => {
  it.each([204, 404, 410])('resposta %i conta como feito', async (status) => {
    const { calls, fetch } = fakeFetch(new Response(null, { status }));
    await expect(client(fetch).deleteEvent(ACCESS, 'cal@group.calendar.google.com', event.id)).resolves.toBeUndefined();
    expect(calls[0]).toMatchObject({ method: 'DELETE', url: `${eventUrl}/${event.id}` });
  });
});

describe('classes de erro', () => {
  const failWith = (answer: Response | Error) =>
    client(fakeFetch(answer).fetch).deleteEvent(ACCESS, 'cal@group.calendar.google.com', event.id);

  it.each([
    ['429', Response.json({}, { status: 429 })],
    ['500', new Response('erro', { status: 500 })],
    ['403 rateLimitExceeded', apiError(403, 'rateLimitExceeded')],
    ['403 userRateLimitExceeded', apiError(403, 'userRateLimitExceeded')],
    ['tempo esgotado', Object.assign(new Error('timeout'), { name: 'TimeoutError' })],
  ])('%s é GoogleRetryableError', async (_, answer) => {
    await expect(failWith(answer)).rejects.toThrow(GoogleRetryableError);
  });

  it('403 sem ser de limite é GoogleError, sem o token na mensagem', async () => {
    const error = await failWith(apiError(403, 'forbidden')).catch((e: Error) => e);
    expect(error).toBeInstanceOf(GoogleError);
    expect(error).not.toBeInstanceOf(GoogleRetryableError);
    expect((error as Error).message).not.toContain(ACCESS);
  });
});
