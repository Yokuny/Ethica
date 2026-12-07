import { connect } from '@fielddesk/db';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';

// Partial mock: only the connection is simulated; pure helpers (daily reminder dates) stay real.
vi.mock('@fielddesk/db', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fielddesk/db')>()),
  connect: vi.fn().mockRejectedValue(new Error('Mongo indisponível')),
  syncIndexes: vi.fn(),
  provisionSearchIndexes: vi.fn().mockResolvedValue([]),
  migrateCases: vi.fn(),
  migrateUsers: vi.fn(),
  backfillCalendarEntries: vi.fn(),
}));

describe('buildApp', () => {
  it('is testable via supertest without opening a port, and GET /health responds 200 with {success:true, data:{...}}', async () => {
    const app = buildApp();

    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { service: 'api' }, message: '' });
  });
});

describe('start', () => {
  it('exits the process with code 1 and logs explicitly when Mongo is unavailable at boot', async () => {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { start } = await import('./server.js');
    await start();

    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(errorSpy.mock.calls[0][0] as string);
    expect(logged.event).toBe('server.boot_failed');
    expect(logged.message).toContain('Mongo indisponível');

    exitSpy.mockRestore();
    errorSpy.mockRestore();
  });
});

// `connect` is overridden only for THIS call (mockResolvedValueOnce) — the
// file's default mock (always rejects) still applies to the other tests.
describe('start (success path — wiring smoke test)', () => {
  it('returns {httpServer} listening on the given port', async () => {
    vi.mocked(connect).mockResolvedValueOnce(undefined);

    const { start } = await import('./server.js');
    const handle = await start({ port: 0 });

    expect(handle?.httpServer.listening).toBe(true);
    await new Promise<void>((resolve, reject) => {
      handle?.httpServer.close((err) => (err ? reject(err) : resolve()));
    });
  });
});
