import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../tests/helpers/db.helper.js';
import { Appointment } from './models/appointment.model.js';
import { Case } from './models/case.model.js';
import { Notification } from './models/notification.model.js';
import { Tenant } from './models/tenant.model.js';
import { listExternalCalendarInput, listTrackedCases } from './workerReads.js';

const now = new Date('2026-11-24T09:00:00.000Z');

describe('listTrackedCases (PAC-03)', () => {
  useTestDb();

  const seedTenant = (document: string, automation: boolean) =>
    Tenant.create({
      name: `Escritório ${document}`,
      document,
      status: 'active',
      ...(automation ? { automationUntil: new Date('2027-01-01T03:00:00.000Z') } : {}),
    });
  const seedCase = (tenant: { _id: mongoose.Types.ObjectId }, processNumber: string, extra: object = {}) =>
    Case.create({
      Tenant: tenant._id,
      processNumber,
      courtType: 'labor',
      serviceType: 'expert_examination',
      phase: 'awaiting_scheduling',
      subject: 'Insalubridade',
      ...extra,
    });

  it('a mesma regra para o worker (todos os escritórios) e para a página (um escritório)', async () => {
    const office = await seedTenant('11222333000181', true);
    const other = await seedTenant('11444777000161', true);
    const withoutModule = await seedTenant('22333444000105', false);
    const tracked = await seedCase(office, '0017068-93.2025.5.16.0008');
    const civil = await seedCase(other, '0000002-00.2026.8.26.0100', { courtType: 'civil' });
    // Electoral justice (J = 6): no court the automation follows.
    await seedCase(office, '0000006-00.2026.6.26.0100');
    await seedCase(office, '0000003-00.2026.5.16.0001', { phase: 'settlement' });
    await seedCase(office, '0000004-00.2026.5.16.0001', { status: 'canceled' });
    const otherTracked = await seedCase(other, '0024364-65.2020.5.24.0091');
    await seedCase(withoutModule, '0000005-00.2026.5.16.0001');

    const all = await listTrackedCases(now);
    expect(all.map((item) => item.caseId).sort()).toEqual([tracked.id, otherTracked.id, civil.id].sort());

    const mine = await listTrackedCases(now, office.id);
    expect(mine).toEqual([
      expect.objectContaining({
        tenantId: office.id,
        caseId: tracked.id,
        processNumber: '0017068-93.2025.5.16.0008',
        court: 'TRT16',
      }),
    ]);
    expect(all.filter((item) => item.tenantId === office.id)).toEqual(mine);
    expect(await listTrackedCases(now, withoutModule.id)).toEqual([]);
  });
});

describe('listExternalCalendarInput (GAG-02)', () => {
  useTestDb();

  it('o mesmo conjunto do link iCal: compromissos da janela não cancelados, prazos pendentes e o resumo do serviço', async () => {
    const office = await Tenant.create({ name: 'Escritório', document: '11222333000181', status: 'active' });
    const other = await Tenant.create({ name: 'Outro', document: '11444777000161', status: 'active' });
    const party = (name: string, side: 'plaintiff' | 'defendant', type: 'party' | 'lawyer' = 'party') => ({
      Party: new mongoose.Types.ObjectId(),
      name,
      side,
      type,
    });
    const legalCase = await Case.create({
      Tenant: office._id,
      processNumber: '0017068-93.2025.5.16.0008',
      courtType: 'labor',
      serviceType: 'expert_examination',
      phase: 'awaiting_scheduling',
      subject: 'Insalubridade',
      parties: [party('Ana', 'plaintiff'), party('Dr. Lima', 'plaintiff', 'lawyer'), party('Acme', 'defendant')],
    });
    const appointment = (title: string, start: string, extra: object = {}) =>
      Appointment.create({
        Tenant: office._id,
        type: 'inspection',
        title,
        start: new Date(start),
        end: new Date(new Date(start).getTime() + 3_600_000),
        ...extra,
      });
    const inWindow = await appointment('Vistoria', '2026-12-01T13:00:00.000Z', { Case: legalCase._id });
    await appointment('Cancelada', '2026-12-02T13:00:00.000Z', { status: 'canceled' });
    // 60 days back is the limit of the window.
    await appointment('Antiga', '2026-09-01T13:00:00.000Z');
    const deadline = (
      title: string,
      status: 'pending' | 'filed',
      kind: 'deadline' | 'alert' = 'deadline',
      tenant = office._id,
    ) =>
      Notification.create({
        Tenant: tenant,
        kind,
        module: 'expert_cases',
        source: 'user',
        title,
        dueDate: '2026-12-10',
        status,
        ...(status === 'filed' ? { filedDate: '2026-11-20' } : {}),
        Case: legalCase._id,
      });
    const pending = await deadline('Entrega do laudo', 'pending');
    const alert = await deadline('Quesitos', 'pending', 'alert');
    await deadline('Protocolado', 'filed');
    await deadline('De outro escritório', 'pending', 'deadline', other._id);

    const input = await listExternalCalendarInput(office.id, now);

    expect(input.appointments).toEqual([
      expect.objectContaining({ id: inWindow.id, title: 'Vistoria', caseId: legalCase.id, status: 'scheduled' }),
    ]);
    expect(input.deadlines.map((item) => item.id).sort()).toEqual([pending.id, alert.id].sort());
    expect(input.summaries.get(legalCase.id)).toEqual({
      processNumber: '0017068-93.2025.5.16.0008',
      subject: 'Insalubridade',
      plaintiff: 'Ana',
      defendant: 'Acme',
    });
  });
});
