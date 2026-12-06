// @vitest-environment jsdom
import { toast as sonner } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { get, post } from '../api/client.api.js';
import { FEEDBACK_OPEN_EVENT, toast } from './toast.helper.js';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const answer = (status: number, message: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ status, json: () => Promise.resolve({ success: false, message }) }),
  );
const signedIn = () => document.body.setAttribute('data-app-experience', '');
const action = () => vi.mocked(sonner.error).mock.calls[0][1]?.action as { label: string; onClick: () => void };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
  document.body.removeAttribute('data-app-experience');
});

describe('toast.error "Enviar erro" (AD-357)', () => {
  it('offers the send on an unexpected server error, with the call and the status and nothing of the content', async () => {
    signedIn();
    answer(500, 'internal_error');
    const opened = vi.fn();
    window.addEventListener(FEEDBACK_OPEN_EVENT, opened);

    const res = await post('/parties?q=segredo', { name: 'Cliente' });
    toast.error(res.message as string);

    expect(action().label).toBe('Enviar erro');
    action().onClick();
    expect((opened.mock.calls[0][0] as CustomEvent).detail).toEqual({
      message: 'Erro interno do servidor. Tente novamente.',
      call: 'POST /parties',
      status: 500,
    });
    window.removeEventListener(FEEDBACK_OPEN_EVENT, opened);
  });

  it('offers it when the server does not answer', async () => {
    signedIn();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    toast.error((await get('/parties')).message as string);

    expect(action().label).toBe('Enviar erro');
  });

  it.each([
    [400, 'invalid_data'],
    [403, 'no_permission'],
    [404, 'not_found'],
    [429, 'too_many_attempts'],
    [502, 'email_send_failed'],
    [503, 'search_unavailable'],
  ])('does not offer it on %i %s', async (status, key) => {
    signedIn();
    answer(status, key);

    toast.error((await get('/parties')).message as string);

    expect(sonner.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sonner.error).mock.calls[0][1]).toBeUndefined();
  });

  it('does not offer it for a failure of the feedback itself, outside the signed-in area or for an old failure', async () => {
    signedIn();
    answer(500, 'internal_error');
    toast.error((await post('/feedback', {})).message as string);
    expect(vi.mocked(sonner.error).mock.calls[0][1]).toBeUndefined();

    document.body.removeAttribute('data-app-experience');
    const res = await get('/expert-cases');
    toast.error(res.message as string);
    expect(vi.mocked(sonner.error).mock.calls[1][1]).toBeUndefined();

    signedIn();
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 11_000);
    toast.error(res.message as string);
    expect(vi.mocked(sonner.error).mock.calls[2][1]).toBeUndefined();
  });
});
