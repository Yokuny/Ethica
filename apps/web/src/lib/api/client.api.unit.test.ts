import { afterEach, describe, expect, it, vi } from 'vitest';
import { del, get, getFile, getWithStatus, patch, post, put, uploadFile } from './client.api.js';

describe('client.api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('get', () => {
    it('sends credentials:"include" and returns the ApiResponse<T> shape on success', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true, data: { id: '1' }, message: '' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await get<{ id: string }>('/invites/abc');

      expect(result).toEqual({ success: true, data: { id: '1' }, message: '' });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/invites/abc'),
        expect.objectContaining({ method: 'GET', credentials: 'include' }),
      );
    });

    it('passes through a backend error ApiResponse (success:false) without throwing, translating its message key', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: false, message: 'invalid_link' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await get('/invites/bad-token');

      expect(result).toEqual({ success: false, message: 'Link inválido.' });
    });

    it('never throws on a network failure — returns an ApiResponse with success:false and a readable message (FND-10/AC4)', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

      const result = await get('/auth/session');

      expect(result.success).toBe(false);
      expect(result.message).toBe('Não foi possível conectar ao servidor. Tente novamente.');
    });
  });

  describe('post', () => {
    it('sends a JSON body with Content-Type and credentials:"include"', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true, message: 'signed_in_successfully' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await post('/auth/access-key', { email: 'a@b.com' });

      expect(result).toEqual({ success: true, message: 'Login realizado com sucesso.' });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/auth/access-key'),
        expect.objectContaining({
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'a@b.com' }),
        }),
      );
    });
  });

  describe('patch', () => {
    it('sends a JSON body with Content-Type, credentials:"include" and method:"PATCH", returning the ApiResponse<T> shape on success', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true, data: { id: 'c1', status: 'won' }, message: '' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await patch<{ id: string; status: string }>('/customers/c1', { status: 'won' });

      expect(result).toEqual({ success: true, data: { id: 'c1', status: 'won' }, message: '' });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/customers/c1'),
        expect.objectContaining({
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'won' }),
        }),
      );
    });

    it('never throws on a network failure — returns an ApiResponse with success:false and a readable message', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

      const result = await patch('/customers/c1', { status: 'won' });

      expect(result.success).toBe(false);
      expect(result.message).toBe('Não foi possível conectar ao servidor. Tente novamente.');
    });
  });

  describe('put', () => {
    it('sends a JSON body with Content-Type, credentials:"include" and method:"PUT", returning the ApiResponse<T> shape on success', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true, data: { maxSlotsPerResponse: 10 }, message: '' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await put<{ maxSlotsPerResponse: number }>('/scheduling-settings', { maxSlotsPerResponse: 10 });

      expect(result).toEqual({ success: true, data: { maxSlotsPerResponse: 10 }, message: '' });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/scheduling-settings'),
        expect.objectContaining({
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ maxSlotsPerResponse: 10 }),
        }),
      );
    });

    it('never throws on a network failure — returns an ApiResponse with success:false and a readable message', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

      const result = await put('/scheduling-settings', { maxSlotsPerResponse: 10 });

      expect(result.success).toBe(false);
      expect(result.message).toBe('Não foi possível conectar ao servidor. Tente novamente.');
    });
  });

  describe('del', () => {
    it('sends no body, credentials:"include" and method:"DELETE", returning the ApiResponse<T> shape on success', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true, data: { deleted: true }, message: '' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await del<{ deleted: true }>('/appointments/blocks/b1');

      expect(result).toEqual({ success: true, data: { deleted: true }, message: '' });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/appointments/blocks/b1'),
        expect.objectContaining({ method: 'DELETE', credentials: 'include', headers: undefined, body: undefined }),
      );
    });

    it('never throws on a network failure — returns an ApiResponse with success:false and a readable message', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

      const result = await del('/appointments/blocks/b1');

      expect(result.success).toBe(false);
      expect(result.message).toBe('Não foi possível conectar ao servidor. Tente novamente.');
    });
  });

  describe('getWithStatus', () => {
    it('returns the ApiResponse<T> shape plus the raw HTTP status on success', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve({ success: true, data: { date: '2026-09-16' }, message: '' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await getWithStatus<{ date: string }>('/appointment-confirmations/tok1');

      expect(result).toEqual({ success: true, data: { date: '2026-09-16' }, message: '', status: 200 });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/appointment-confirmations/tok1'),
        expect.objectContaining({ method: 'GET', credentials: 'include' }),
      );
    });

    it('carries a 404 status through on a not-found response (never collapsed into the generic error message)', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        status: 404,
        json: () => Promise.resolve({ success: false, message: 'invalid_link' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await getWithStatus('/appointment-confirmations/bad-token');

      expect(result.status).toBe(404);
      expect(result.success).toBe(false);
      expect(result.message).toBe('Link inválido.');
    });

    it('carries a 410 status through on an expired-token response', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        status: 410,
        json: () => Promise.resolve({ success: false, message: 'expired_link' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await getWithStatus('/appointment-confirmations/expired-token');

      expect(result.status).toBe(410);
      expect(result.success).toBe(false);
    });

    it('never throws on a network failure — returns success:false, status:0 and a readable message', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

      const result = await getWithStatus('/appointment-confirmations/tok1');

      expect(result).toEqual({
        success: false,
        message: 'Não foi possível conectar ao servidor. Tente novamente.',
        status: 0,
      });
    });
  });

  // AD-334: the file goes straight to the bucket, the API only signs and confirms.
  describe('uploadFile', () => {
    const json = (body: unknown) => ({ ok: true, json: () => Promise.resolve(body) });

    it('pede o link, envia ao bucket sem o cookie e confirma pelo id devolvido', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          json({
            success: true,
            data: { url: 'https://bucket/a', headers: { 'Content-Type': 'application/pdf' }, uploadId: 'u1' },
          }),
        )
        .mockResolvedValueOnce({ ok: true })
        .mockResolvedValueOnce(json({ success: true, data: { id: 'c1' } }));
      vi.stubGlobal('fetch', fetchMock);

      const file = new Blob(['%PDF-1.7']);
      const result = await uploadFile('/expert-cases/c1/attachments', file, 'application/pdf', {
        confirm: { name: 'a.pdf' },
      });

      expect(result).toEqual({ success: true, data: { id: 'c1' } });
      expect(fetchMock.mock.calls[0]?.[0]).toContain('/expert-cases/c1/attachments/upload');
      expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toEqual({ mime: 'application/pdf', bytes: file.size });
      expect(fetchMock.mock.calls[1]).toEqual([
        'https://bucket/a',
        { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: file },
      ]);
      expect(fetchMock.mock.calls[2]?.[0]).toContain('/expert-cases/c1/attachments/u1/confirm');
      expect(JSON.parse(fetchMock.mock.calls[2]?.[1].body)).toEqual({ name: 'a.pdf' });
    });

    it('arquivo já gravado (done) só confirma de novo, sem enviar ao bucket', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(json({ success: true, data: { done: true } }))
        .mockResolvedValueOnce(json({ success: true, data: { src: '/x' } }));
      vi.stubGlobal('fetch', fetchMock);

      await uploadFile('/expert-reports/r1/media/m1', new Blob(['x']), 'image/jpeg');

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1]?.[0]).toContain('/expert-reports/r1/media/m1/confirm');
    });

    it('bucket recusou: não confirma e avisa a falha do envio', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(json({ success: true, data: { url: 'https://bucket/a', headers: {} } }))
        .mockResolvedValueOnce({ ok: false });
      vi.stubGlobal('fetch', fetchMock);

      const result = await uploadFile('/inspections/a1/media/m1', new Blob(['x']), 'image/jpeg');

      expect(result).toEqual({ success: false, message: 'Falha no envio' });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('getFile', () => {
    it('link assinado: baixa direto do bucket e usa o nome devolvido pela API', async () => {
      const blob = new Blob(['%PDF']);
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }),
          json: () => Promise.resolve({ success: true, data: { url: 'https://bucket/a', name: 'Laudo técnico.pdf' } }),
        })
        .mockResolvedValueOnce({ ok: true, blob: () => Promise.resolve(blob) });
      vi.stubGlobal('fetch', fetchMock);

      expect(await getFile('/expert-reports/r1/pdf')).toEqual({ success: true, blob, filename: 'Laudo técnico.pdf' });
      expect(fetchMock.mock.calls[1]).toEqual(['https://bucket/a']);
    });
  });
});
