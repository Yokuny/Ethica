import { connect, disconnect, syncWorkerIndexes, WorkerJob } from '@fielddesk/db';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { scheduleTick } from './scheduler.js';

describe('agendador do worker', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await syncWorkerIndexes();
  });
  afterEach(async () => {
    await WorkerJob.deleteMany({});
  });
  afterAll(async () => {
    await disconnect();
  });

  it('a consulta ao Datajud começa às 05:00 de Brasília, uma vez por dia (AD-303)', async () => {
    expect(await scheduleTick(new Date('2026-11-25T07:59:00.000Z'))).not.toContain('court_refresh');
    expect(await scheduleTick(new Date('2026-11-25T08:00:00.000Z'))).toContain('court_refresh');
    expect(await scheduleTick(new Date('2026-11-25T12:00:00.000Z'))).not.toContain('court_refresh');
  });

  it('a leitura do DJEN começa às 04:00 de Brasília, uma vez por dia (AD-323)', async () => {
    expect(await scheduleTick(new Date('2026-11-25T06:59:00.000Z'))).not.toContain('djen_read');
    expect(await scheduleTick(new Date('2026-11-25T07:00:00.000Z'))).toContain('djen_read');
    expect(await scheduleTick(new Date('2026-11-25T12:00:00.000Z'))).not.toContain('djen_read');
  });

  it('o e-mail de termos novos sai na segunda a partir das 08:00 de Brasília, uma vez por semana', async () => {
    // 2026-11-30 is a Monday.
    expect(await scheduleTick(new Date('2026-11-30T10:59:00.000Z'))).not.toContain('djen_terms');
    expect(await scheduleTick(new Date('2026-11-30T11:00:00.000Z'))).toContain('djen_terms');
    expect(await scheduleTick(new Date('2026-11-30T15:00:00.000Z'))).not.toContain('djen_terms');
    expect(await scheduleTick(new Date('2026-12-01T15:00:00.000Z'))).not.toContain('djen_terms');
  });
});
