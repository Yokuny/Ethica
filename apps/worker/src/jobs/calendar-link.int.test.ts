import { randomBytes } from 'node:crypto';
import {
  Appointment,
  CalendarLink,
  type CalendarLinkDocument,
  Case,
  connect,
  disconnect,
  encrypt,
  Notification,
  syncWorkerIndexes,
  Tenant,
  User,
  WorkerJob,
} from '@fielddesk/db';
import {
  GoogleAuthError,
  type GoogleCalendarClient,
  type GoogleCalendarEvent,
  GoogleError,
  GoogleNotFoundError,
  GoogleRetryableError,
} from '@fielddesk/google-calendar';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sweepCalendarLinks, syncCalendarLink } from './calendar-link.js';

// 2026-12-12 12:00 in São Paulo.
const now = new Date('2026-12-12T15:00:00.000Z');
const later = new Date('2026-12-12T15:30:00.000Z');
const secretKey = randomBytes(32).toString('base64');
const appUrl = 'https://app.fielddesk.test';

// Google Calendar in memory: records each call and keeps the events of each calendar.
const fakeGoogle = () => {
  const calls: string[] = [];
  const events = new Map<string, GoogleCalendarEvent>();
  const fail: {
    refresh?: Error;
    upsert?: (event: GoogleCalendarEvent) => Error | undefined;
    revoke?: Error;
    create?: Error;
    deleteCalendar?: Error;
  } = {};
  let calendars = 0;
  const client: GoogleCalendarClient = {
    authorizationUrl: () => '',
    exchangeCode: async () => {
      throw new Error('não usado pelo worker');
    },
    refreshAccessToken: async () => {
      calls.push('refresh');
      if (fail.refresh) throw fail.refresh;
      return 'access-token';
    },
    revoke: async () => {
      calls.push('revoke');
      if (fail.revoke) throw fail.revoke;
    },
    createCalendar: async (_token, { summary, timeZone }) => {
      calls.push(`createCalendar:${summary}:${timeZone}`);
      if (fail.create) throw fail.create;
      // Gives the other sending the chance to run in the middle (two at the same time).
      await new Promise((resolve) => setTimeout(resolve, 20));
      calendars += 1;
      return `calendar${calendars}`;
    },
    deleteCalendar: async (_token, calendarId) => {
      calls.push(`deleteCalendar:${calendarId}`);
      if (fail.deleteCalendar) throw fail.deleteCalendar;
    },
    upsertEvent: async (_token, _calendarId, event, known) => {
      const error = fail.upsert?.(event);
      if (error) throw error;
      calls.push(`${known ? 'update' : 'insert'}:${event.id}`);
      events.set(event.id, event);
      return { htmlLink: `https://calendar.google.com/event?eid=${event.id}` };
    },
    deleteEvent: async (_token, _calendarId, eventId) => {
      calls.push(`deleteEvent:${eventId}`);
      events.delete(eventId);
    },
  };
  return { client, calls, events, fail };
};

type Ids = { _id: CalendarLinkDocument['_id'] };

describe('Google Agenda pelo worker (GAG-02 a GAG-04, AD-373)', () => {
  let google: ReturnType<typeof fakeGoogle>;
  let tenant: Ids & { id: string };
  let user: Ids & { id: string };
  let legalCase: Ids;
  const deps = () => ({ google: google.client, secretKey, appUrl });

  const seedLink = (extra: object = {}) =>
    CalendarLink.create({
      Tenant: tenant._id,
      User: user._id,
      googleSub: 'sub-1',
      googleEmail: 'perita@gmail.com',
      refreshToken: encrypt('refresh-token', secretKey),
      pendingSince: now,
      ...extra,
    });
  const seedAppointment = (extra: object = {}) =>
    Appointment.create({
      Tenant: tenant._id,
      type: 'inspection',
      title: 'Vistoria na fábrica',
      start: new Date('2026-12-15T13:00:00.000Z'),
      end: new Date('2026-12-15T15:00:00.000Z'),
      location: 'Rua A, 10',
      ...extra,
    });
  const seedDeadline = (extra: object = {}) =>
    Notification.create({
      Tenant: tenant._id,
      kind: 'deadline',
      module: 'expert_cases',
      source: 'user',
      title: 'Entrega do laudo',
      dueDate: '2026-12-20',
      status: 'pending',
      Case: legalCase._id,
      ...extra,
    });
  const sync = (linkId: string, at = now) => syncCalendarLink(deps(), linkId, at);
  const findLink = (id: string) => CalendarLink.findById(id).lean();

  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
    await syncWorkerIndexes();
    await Promise.all([CalendarLink.createIndexes(), User.createIndexes()]);
  });
  beforeEach(async () => {
    google = fakeGoogle();
    tenant = await Tenant.create({ name: 'Escritório', document: '11222333000181', status: 'active' });
    user = await User.create({
      name: 'Perita',
      email: 'perita@fielddesk.test',
      Tenant: tenant._id,
      role: ['admin'],
      practice: 'court_expert',
    });
    legalCase = await Case.create({
      Tenant: tenant._id,
      processNumber: '0017068-93.2025.5.16.0008',
      courtType: 'labor',
      serviceType: 'expert_examination',
      phase: 'awaiting_scheduling',
      subject: 'Insalubridade',
    });
  });
  afterEach(async () => {
    await Promise.all([
      Appointment.deleteMany({}),
      CalendarLink.deleteMany({}),
      Case.deleteMany({}),
      Notification.deleteMany({}),
      Tenant.deleteMany({}),
      User.deleteMany({}),
      WorkerJob.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await disconnect();
  });

  it('primeira carga: cria o calendário e envia compromissos e prazos; repetir não reenvia nada', async () => {
    const appointment = await seedAppointment();
    const deadline = await seedDeadline();
    const link = await seedLink();

    expect(await sync(link.id)).toBe('synced');
    const appointmentKey = `appointment${appointment.id}`;
    const deadlineKey = `deadline${deadline.id}`;
    expect(google.calls).toEqual([
      'refresh',
      'createCalendar:Field Desk:America/Sao_Paulo',
      `insert:${appointmentKey}`,
      `insert:${deadlineKey}`,
    ]);
    expect(google.events.get(appointmentKey)).toMatchObject({
      summary: 'Vistoria na fábrica',
      location: 'Rua A, 10',
      start: { dateTime: '2026-12-15T13:00:00.000Z', timeZone: 'America/Sao_Paulo' },
      reminders: { useDefault: true },
    });
    expect(google.events.get(appointmentKey)?.description).toContain(
      `Altere no Field Desk: ${appUrl}/agenda?date=2026-12-15&appointmentId=${appointment.id}`,
    );
    expect(google.events.get(deadlineKey)).toMatchObject({
      summary: 'Prazo: Entrega do laudo',
      start: { date: '2026-12-20' },
      end: { date: '2026-12-21' },
      transparency: 'transparent',
    });
    expect(google.events.get(deadlineKey)?.description).toContain('Processo: 0017068-93.2025.5.16.0008');
    const saved = await findLink(link.id);
    expect(saved).toMatchObject({ calendarId: 'calendar1', status: 'active', lastSyncAt: now });
    expect(saved?.pendingSince).toBeUndefined();
    expect(saved?.lockedUntil).toBeUndefined();
    expect(Object.keys(saved?.sent ?? {}).sort()).toEqual([appointmentKey, deadlineKey].sort());
    expect(saved?.sent[appointmentKey]?.htmlLink).toBe(`https://calendar.google.com/event?eid=${appointmentKey}`);

    // Nothing changed: no token renewed, no call to Google.
    google.calls.length = 0;
    expect(await sync(link.id, later)).toBe('unchanged');
    expect(google.calls).toEqual([]);
    expect((await findLink(link.id))?.lastSyncAt).toEqual(later);
  });

  it('mudança regrava só o item; exclusão e cancelamento apagam o evento', async () => {
    const changed = await seedAppointment();
    const canceled = await seedAppointment({ title: 'Audiência', type: 'hearing' });
    const deleted = await seedDeadline();
    const kept = await seedDeadline({ title: 'Quesitos', dueDate: '2026-12-22' });
    const link = await seedLink();
    await sync(link.id);
    google.calls.length = 0;

    await Appointment.updateOne({ _id: changed._id }, { $set: { title: 'Vistoria remarcada' } });
    await Appointment.updateOne({ _id: canceled._id }, { $set: { status: 'canceled' } });
    await Notification.deleteOne({ _id: deleted._id });
    expect(await sync(link.id, later)).toBe('synced');

    expect(google.calls.sort()).toEqual(
      [
        'refresh',
        `update:appointment${changed.id}`,
        `deleteEvent:appointment${canceled.id}`,
        `deleteEvent:deadline${deleted.id}`,
      ].sort(),
    );
    const sent = Object.keys((await findLink(link.id))?.sent ?? {}).sort();
    expect(sent).toEqual([`appointment${changed.id}`, `deadline${kept.id}`].sort());
  });

  it('permissão tirada no Google (invalid_grant) desconecta sem apagar nada', async () => {
    await seedAppointment();
    const link = await seedLink();
    google.fail.refresh = new GoogleAuthError('Google refresh: 400 invalid_grant');

    expect(await sync(link.id)).toBe('disconnected');
    expect(await findLink(link.id)).toMatchObject({ status: 'disconnected' });

    // A disconnected link waits for "Vincular de novo": the next sending does nothing.
    google.calls.length = 0;
    expect(await sync(link.id, later)).toBe('disconnected');
    expect(google.calls).toEqual([]);
  });

  it('calendário apagado no Google desconecta e esquece o calendário', async () => {
    await seedAppointment();
    const link = await seedLink({ calendarId: 'calendar-gone', sent: {} });
    google.fail.upsert = () => new GoogleNotFoundError('Google upsertEvent: calendário inexistente');

    expect(await sync(link.id)).toBe('disconnected');
    const saved = await findLink(link.id);
    expect(saved).toMatchObject({ status: 'disconnected', sent: {} });
    expect(saved?.calendarId).toBeUndefined();
  });

  it('falha temporária no meio preserva o que já foi enviado; a repetição envia só o resto', async () => {
    const first = await seedAppointment();
    const second = await seedDeadline();
    const link = await seedLink();
    google.fail.upsert = (event) =>
      event.id === `deadline${second.id}` ? new GoogleRetryableError('Google upsertEvent: 503') : undefined;

    await expect(sync(link.id)).rejects.toThrow(GoogleRetryableError);
    const partial = await findLink(link.id);
    expect(Object.keys(partial?.sent ?? {})).toEqual([`appointment${first.id}`]);
    expect(partial?.pendingSince).toEqual(now);
    expect(partial?.lockedUntil).toBeUndefined();

    google.fail.upsert = undefined;
    google.calls.length = 0;
    expect(await sync(link.id, later)).toBe('synced');
    expect(google.calls).toEqual(['refresh', `insert:deadline${second.id}`]);
  });

  it('dois envios do mesmo vínculo ao mesmo tempo: só um cria o calendário', async () => {
    await seedAppointment();
    const link = await seedLink();

    const results = await Promise.all([sync(link.id), sync(link.id)]);

    expect(results.sort()).toEqual(['busy', 'synced']);
    expect(google.calls.filter((call) => call.startsWith('createCalendar'))).toHaveLength(1);
  });

  it('mudança gravada durante o envio pede outro envio', async () => {
    await seedAppointment();
    const link = await seedLink();
    // The api writes a new pendingSince while the calendar is being created.
    const createCalendar = google.client.createCalendar;
    google.client.createCalendar = async (token, input) => {
      await CalendarLink.updateOne({ _id: link._id }, { $set: { pendingSince: later } });
      return createCalendar(token, input);
    };

    expect(await sync(link.id)).toBe('synced');
    expect((await findLink(link.id))?.pendingSince).toEqual(later);
    expect(await WorkerJob.countDocuments({ kind: 'calendar_link_sync', 'payload.linkId': link.id })).toBe(1);
  });

  it('desvincular: apaga o calendário, revoga a credencial e o documento some', async () => {
    const link = await seedLink({ calendarId: 'calendar1', status: 'unlinking' });

    expect(await sync(link.id)).toBe('unlinked');
    expect(google.calls).toEqual(['refresh', 'deleteCalendar:calendar1', 'revoke']);
    expect(await findLink(link.id)).toBeNull();
  });

  it('desvincular com credencial já inválida só apaga o documento', async () => {
    const link = await seedLink({ calendarId: 'calendar1', status: 'unlinking' });
    google.fail.refresh = new GoogleAuthError('Google refresh: 400 invalid_grant');

    expect(await sync(link.id)).toBe('unlinked');
    expect(google.calls).toEqual(['refresh']);
    expect(await findLink(link.id)).toBeNull();
  });

  it('desvincular com a revogação recusada (token já inválido) ainda apaga o documento', async () => {
    const link = await seedLink({ calendarId: 'calendar1', status: 'unlinking' });
    google.fail.revoke = new GoogleError('Google revoke: 400 invalid_token');

    expect(await sync(link.id)).toBe('unlinked');
    expect(await findLink(link.id)).toBeNull();
  });

  it('desvincular com outro vínculo vivo da mesma conta do Google não revoga', async () => {
    const old = await seedLink({ calendarId: 'calendar1', status: 'unlinking' });
    // The same person linked the same account again before the cleanup ran.
    await seedLink({ calendarId: 'calendar2' });

    expect(await sync(old.id)).toBe('unlinked');
    expect(google.calls).toEqual(['refresh', 'deleteCalendar:calendar1']);
    expect(await findLink(old.id)).toBeNull();
  });

  it('pessoa desativada cai na limpeza', async () => {
    const link = await seedLink({ calendarId: 'calendar1' });
    await User.updateOne({ _id: user._id }, { $set: { active: false } });

    expect(await sync(link.id)).toBe('unlinked');
    expect(google.calls).toEqual(['refresh', 'deleteCalendar:calendar1', 'revoke']);
    expect(await findLink(link.id)).toBeNull();
  });

  it('pessoa desativada com o vínculo desconectado também cai na limpeza', async () => {
    const link = await seedLink({ status: 'disconnected', calendarId: 'calendar1' });
    await User.updateOne({ _id: user._id }, { $set: { active: false } });

    expect(await sync(link.id)).toBe('unlinked');
    expect(await findLink(link.id)).toBeNull();
  });

  it('pessoa que perdeu a agenda na matriz de permissões cai na limpeza (AD-376)', async () => {
    const link = await seedLink({ calendarId: 'calendar1' });
    await User.updateOne({ _id: user._id }, { $set: { role: ['operator'], permissions: { finance: ['view'] } } });

    expect(await sync(link.id)).toBe('unlinked');
    expect(await findLink(link.id)).toBeNull();
  });

  it('desvincular com a chave trocada ou erro definitivo do Google ainda apaga o documento', async () => {
    const wrongKey = await seedLink({
      status: 'unlinking',
      refreshToken: encrypt('refresh-token', randomBytes(32).toString('base64')),
    });
    expect(await sync(wrongKey.id)).toBe('unlinked');
    expect(google.calls).toEqual([]);
    expect(await findLink(wrongKey.id)).toBeNull();

    google.fail.deleteCalendar = new GoogleError('Google deleteCalendar: 403');
    const refused = await seedLink({ status: 'unlinking', calendarId: 'calendar1' });
    expect(await sync(refused.id)).toBe('unlinked');
    expect(await findLink(refused.id)).toBeNull();
  });

  it('desvincular com falha temporária do Google repete e guarda o documento', async () => {
    google.fail.deleteCalendar = new GoogleRetryableError('Google deleteCalendar: 503');
    const link = await seedLink({ status: 'unlinking', calendarId: 'calendar1' });
    await expect(sync(link.id)).rejects.toThrow(GoogleRetryableError);
    expect(await findLink(link.id)).not.toBeNull();
  });

  it('calendário recusado pelo Google (escopo desmarcado) desconecta em vez de repetir', async () => {
    await seedAppointment();
    google.fail.create = new GoogleError('Google createCalendar: 403 insufficientPermissions');
    const link = await seedLink();

    expect(await sync(link.id)).toBe('disconnected');
    expect(await findLink(link.id)).toMatchObject({ status: 'disconnected' });
  });

  it('evento recusado pelo Google em definitivo é pulado e os outros seguem', async () => {
    const refused = await seedAppointment({ title: 'Recusado' });
    await seedDeadline();
    google.fail.upsert = (event) =>
      event.id === `appointment${refused.id}` ? new GoogleError('Google upsertEvent: 400') : undefined;
    const link = await seedLink();

    expect(await sync(link.id)).toBe('synced');
    const saved = await findLink(link.id);
    expect(Object.keys(saved?.sent ?? {})).toHaveLength(1);
    expect(saved?.sent).not.toHaveProperty(`appointment${refused.id}`);
  });

  it('escritório fechado não envia e o envio fica pendente', async () => {
    await seedAppointment();
    const link = await seedLink();
    await Tenant.updateOne({ _id: tenant._id }, { $set: { status: 'suspended' } });

    expect(await sync(link.id)).toBe('closed');
    expect(google.calls).toEqual([]);
    expect((await findLink(link.id))?.pendingSince).toEqual(now);
  });

  it('sem client ou sem chave, os jobs terminam sem fazer nada', async () => {
    const link = await seedLink();

    expect(await syncCalendarLink({ appUrl }, link.id, now)).toBe('not_configured');
    expect(await sweepCalendarLinks({ google: google.client, appUrl })).toEqual({ enqueued: 0 });
    expect(await findLink(link.id)).toMatchObject({ pendingSince: now });
  });

  it('varredura enfileira um envio por vínculo, desconectado incluído (pessoa desativada cai na limpeza)', async () => {
    const active = await seedLink();
    const other = await User.create({
      name: 'Assistente',
      email: 'assistente@fielddesk.test',
      Tenant: tenant._id,
      role: ['operator'],
      practice: 'court_expert',
    });
    const disconnected = await seedLink({ User: other._id, status: 'disconnected' });
    const unlinking = await seedLink({ User: other._id, status: 'unlinking', googleSub: 'sub-2' });

    expect(await sweepCalendarLinks(deps())).toEqual({ enqueued: 3 });
    const jobs = await WorkerJob.find({ kind: 'calendar_link_sync' }).lean();
    expect(jobs.map((job) => job.payload?.linkId).sort()).toEqual([active.id, disconnected.id, unlinking.id].sort());
  });
});
