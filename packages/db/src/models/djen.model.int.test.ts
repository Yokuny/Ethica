import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../tests/helpers/db.helper.js';
import { CourtDivision } from './court-division.model.js';
import { DjenPublication } from './djen-publication.model.js';
import { DjenReadDay } from './djen-read-day.model.js';
import { Lead } from './lead.model.js';
import { ProspectProcess } from './prospect-process.model.js';

const publication = (djenId: number) => ({
  djenId,
  court: 'TRT2',
  orgId: 1,
  orgName: '1ª Vara do Trabalho de Cidade Exemplo',
  processNumber: '0000001-00.2026.5.02.0001',
  day: '2026-11-30',
  kind: 'Intimação',
  text: 'Texto sintético.',
});

describe('DJEN models', () => {
  useTestDb();

  it('rejects a second publication with the same djenId', async () => {
    await DjenPublication.init();
    await DjenPublication.create(publication(10));

    await expect(DjenPublication.create(publication(10))).rejects.toThrow();
  });

  it('rejects a stage outside the vocabulary', async () => {
    await expect(DjenPublication.create({ ...publication(11), stages: ['invented'] as never })).rejects.toThrow();
  });

  it('rejects a second prospect process with the same process number', async () => {
    await ProspectProcess.init();
    const common = {
      processNumber: '0000001-00.2026.5.02.0001',
      court: 'TRT2',
      orgId: 1,
      orgName: 'Vara',
      lastDay: '2026-11-30',
    };
    await ProspectProcess.create(common);

    await expect(ProspectProcess.create(common)).rejects.toThrow();
  });

  it('keeps one read per day and rejects an unknown court status', async () => {
    await DjenReadDay.init();
    const entry = { court: 'TRT2', status: 'done' as const, readAt: new Date() };
    await DjenReadDay.create({ day: '2026-11-30', courts: [entry] });

    await expect(DjenReadDay.create({ day: '2026-11-30', courts: [] })).rejects.toThrow();
    await expect(
      DjenReadDay.create({ day: '2026-12-01', courts: [{ ...entry, status: 'partial' as never }] }),
    ).rejects.toThrow();
  });

  it('stores the stage trail with the publication it came from', async () => {
    const stored = await ProspectProcess.create({
      processNumber: '0000002-00.2026.5.02.0001',
      court: 'TRT2',
      orgId: 1,
      orgName: 'Vara',
      lastDay: '2026-11-30',
      stages: [
        { stage: 'nomination', day: '2026-11-30', DjenPublication: new mongoose.Types.ObjectId(), cancelled: false },
      ],
    });

    expect(stored.stages[0].stage).toBe('nomination');
  });

  it('indexes the organ id of a division', async () => {
    await CourtDivision.createIndexes();

    const divisionKeys = (await CourtDivision.listIndexes()).map((index) => index.key);

    expect(divisionKeys).toContainEqual({ djenOrgIds: 1 });
  });

  it('requires the organ id on a prospect process', async () => {
    await expect(
      ProspectProcess.create({
        processNumber: '0000003-00.2026.5.02.0001',
        court: 'TRT2',
        orgName: 'Vara',
        lastDay: '2026-11-30',
      }),
    ).rejects.toThrow();
  });

  it('refuses two leads of the same process in the same office, but not in another', async () => {
    await Lead.init();
    const tenant = new mongoose.Types.ObjectId();
    const lead = { Tenant: tenant, processNumber: '0000004-00.2026.5.02.0001' };
    await Lead.create(lead);

    await expect(Lead.create(lead)).rejects.toThrow();
    await expect(Lead.create({ ...lead, Tenant: new mongoose.Types.ObjectId() })).resolves.toBeDefined();
    await expect(Lead.create({ ...lead, processNumber: 'x', followUpOn: '30/11/2026' })).rejects.toThrow();
  });

  it('indexes the expert keys, the organ, the division city and the lead process', async () => {
    await Promise.all([
      Lead.createIndexes(),
      DjenPublication.createIndexes(),
      ProspectProcess.createIndexes(),
      CourtDivision.createIndexes(),
    ]);
    const keysOf = async (model: { listIndexes(): Promise<{ key: object }[]> }) =>
      (await model.listIndexes()).map((index) => index.key);

    expect(await keysOf(DjenPublication)).toContainEqual({ 'experts.keys': 1, day: -1 });
    expect(await keysOf(DjenPublication)).toContainEqual({ court: 1, orgId: 1 });
    expect(await keysOf(ProspectProcess)).toContainEqual({ 'experts.keys': 1 });
    expect(await keysOf(ProspectProcess)).toContainEqual({ court: 1, orgId: 1 });
    expect(await keysOf(CourtDivision)).toContainEqual({ ibgeCode: 1 });
    expect(await keysOf(Lead)).toContainEqual({ processNumber: 1 });
  });
});
