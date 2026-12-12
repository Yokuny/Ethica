import { randomBytes } from 'node:crypto';
import { decrypt, enqueueWorkerJob } from '@fielddesk/db';
import type { GoogleCalendarClient } from '@fielddesk/google-calendar';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../config/env.config.js';
import * as appointmentRepository from './appointment.repository.js';
import { createAppointment } from './appointment.service.js';
import * as calendarLinkRepository from './calendar-link.repository.js';
import { authorizationUrl, link, requestSync } from './calendar-link.service.js';

vi.mock('@fielddesk/db', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fielddesk/db')>()),
  enqueueWorkerJob: vi.fn(),
}));
vi.mock('./calendar-link.repository.js', () => ({
  findLive: vi.fn(),
  createLink: vi.fn(),
  renewLink: vi.fn(),
  markUnlinking: vi.fn(),
  listActiveIds: vi.fn(),
  markPending: vi.fn(),
}));
vi.mock('./appointment.repository.js', () => ({ createAppointment: vi.fn() }));
vi.mock('../case/case.service.js', () => ({ getCase: vi.fn(), findSummariesByIds: vi.fn() }));

const SESSION_TOKEN = 'session-token-a';
const encKey = randomBytes(32).toString('base64');
const client = {
  authorizationUrl: vi.fn(({ state }: { state: string }) => `https://google.test/auth?state=${state}`),
  exchangeCode: vi.fn(),
} as unknown as GoogleCalendarClient;
const provider = { client, encKey };
const ctx = { tenantId: 't1', userId: 'u1', sessionToken: SESSION_TOKEN };

const stateOf = (sessionToken = SESSION_TOKEN): string =>
  new URL(authorizationUrl(provider, sessionToken)).searchParams.get('state') as string;

const LIVE = {
  id: 'link-old',
  googleSub: 'sub-1',
  googleEmail: 'perita@gmail.com',
  status: 'disconnected' as const,
};

describe('calendar-link.service', () => {
  beforeEach(() => {
    vi.mocked(client.exchangeCode).mockResolvedValue({
      refreshToken: 'refresh-1',
      sub: 'sub-1',
      email: 'perita@gmail.com',
    });
    vi.mocked(calendarLinkRepository.createLink).mockResolvedValue('link-new');
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('state', () => {
    it('recusa state de outra sessão sem trocar o código', async () => {
      await expect(link(provider, ctx, { code: 'c', state: stateOf('outra-sessao') })).rejects.toMatchObject({
        message: 'calendar_link_state_invalid',
        status: 400,
      });
      expect(client.exchangeCode).not.toHaveBeenCalled();
    });

    it('recusa state vencido', async () => {
      const expired = jwt.sign({ purpose: 'calendar_link', session: 'x' }, env.SESSION_JWT_SECRET, {
        expiresIn: -10,
      });
      await expect(link(provider, ctx, { code: 'c', state: expired })).rejects.toMatchObject({
        message: 'calendar_link_state_invalid',
      });
    });

    it('recusa state inválido e token de sessão no lugar do state', async () => {
      await expect(link(provider, ctx, { code: 'c', state: 'lixo' })).rejects.toMatchObject({
        message: 'calendar_link_state_invalid',
      });
      const sessionJwt = jwt.sign({ user: 'u1' }, env.SESSION_JWT_SECRET);
      await expect(link(provider, ctx, { code: 'c', state: sessionJwt })).rejects.toMatchObject({
        message: 'calendar_link_state_invalid',
      });
    });

    it('sem provider responde calendar_link_not_configured', () => {
      expect(() => authorizationUrl(undefined, SESSION_TOKEN)).toThrow('calendar_link_not_configured');
    });
  });

  describe('gravar o vínculo', () => {
    it('Google recusou a troca: calendar_link_failed', async () => {
      vi.mocked(client.exchangeCode).mockRejectedValue(new Error('Google exchange: 400 invalid_grant'));
      await expect(link(provider, ctx, { code: 'c', state: stateOf() })).rejects.toMatchObject({
        message: 'calendar_link_failed',
        status: 502,
      });
    });

    it('sem vínculo: cria active com a credencial cifrada e enfileira a primeira carga', async () => {
      vi.mocked(calendarLinkRepository.findLive).mockResolvedValue(null);
      await link(provider, ctx, { code: 'c', state: stateOf() });

      const [, , data] = vi.mocked(calendarLinkRepository.createLink).mock.calls[0] ?? [];
      expect(data?.googleSub).toBe('sub-1');
      expect(decrypt(data?.refreshToken as never, encKey)).toBe('refresh-1');
      expect(enqueueWorkerJob).toHaveBeenCalledWith(
        'calendar_link_sync',
        { linkId: 'link-new' },
        expect.objectContaining({ priority: 1, dedupeKey: expect.stringMatching(/^calendar_link_sync:link-new:\d+$/) }),
      );
    });

    it('mesma conta: renova a credencial no mesmo vínculo', async () => {
      vi.mocked(calendarLinkRepository.findLive).mockResolvedValue(LIVE);
      await link(provider, ctx, { code: 'c', state: stateOf() });

      expect(calendarLinkRepository.renewLink).toHaveBeenCalledWith('t1', 'link-old', expect.anything());
      expect(calendarLinkRepository.markUnlinking).not.toHaveBeenCalled();
      expect(calendarLinkRepository.createLink).not.toHaveBeenCalled();
      expect(enqueueWorkerJob).toHaveBeenCalledWith('calendar_link_sync', { linkId: 'link-old' }, expect.anything());
    });

    it('outra conta: o antigo vai para a limpeza antes de nascer o novo', async () => {
      vi.mocked(calendarLinkRepository.findLive).mockResolvedValue({ ...LIVE, googleSub: 'sub-outra' });
      await link(provider, ctx, { code: 'c', state: stateOf() });

      expect(calendarLinkRepository.markUnlinking).toHaveBeenCalledWith('t1', 'link-old');
      expect(calendarLinkRepository.renewLink).not.toHaveBeenCalled();
      const unlinkOrder = vi.mocked(calendarLinkRepository.markUnlinking).mock.invocationCallOrder[0] as number;
      const createOrder = vi.mocked(calendarLinkRepository.createLink).mock.invocationCallOrder[0] as number;
      expect(unlinkOrder).toBeLessThan(createOrder);
      const linkIds = vi.mocked(enqueueWorkerJob).mock.calls.map(([, payload]) => payload?.linkId);
      expect(linkIds).toEqual(['link-old', 'link-new']);
    });
  });

  describe('requestSync', () => {
    it('marca os vínculos active e enfileira um job por vínculo no balde de 10 s', async () => {
      vi.mocked(calendarLinkRepository.listActiveIds).mockResolvedValue(['l1', 'l2']);
      await requestSync('t1');

      expect(calendarLinkRepository.markPending).toHaveBeenCalledWith('t1', ['l1', 'l2'], expect.any(Date));
      expect(enqueueWorkerJob).toHaveBeenCalledTimes(2);
      const [, , options] = vi.mocked(enqueueWorkerJob).mock.calls[0] ?? [];
      const bucket = Number(options?.dedupeKey?.split(':').at(-1));
      expect(options?.runAt?.getTime()).toBe((bucket + 1) * 10_000);
    });

    it('sem vínculo não grava nem enfileira', async () => {
      vi.mocked(calendarLinkRepository.listActiveIds).mockResolvedValue([]);
      await requestSync('t1');
      expect(calendarLinkRepository.markPending).not.toHaveBeenCalled();
      expect(enqueueWorkerJob).not.toHaveBeenCalled();
    });

    it('falha vira log e não quebra createAppointment', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(calendarLinkRepository.listActiveIds).mockRejectedValue(new Error('banco fora'));
      vi.mocked(appointmentRepository.createAppointment).mockResolvedValue({ id: 'a1' } as never);

      await expect(
        createAppointment('t1', {
          type: 'meeting',
          title: 'Reunião',
          date: '2026-12-20',
          time: '10:00',
          durationMinutes: 60,
        }),
      ).resolves.toMatchObject({ id: 'a1' });
      await vi.waitFor(() => expect(log).toHaveBeenCalled());
      expect(JSON.parse(log.mock.calls[0]?.[0] as string)).toMatchObject({
        event: 'calendar_link.sync_request_failed',
        tenantId: 't1',
      });
      log.mockRestore();
    });
  });
});
