import { type AppointmentType, parseCoordinates } from '@fielddesk/contracts';
import type { AppointmentDocument } from '@fielddesk/db';
import { Appointment, tenantScoped } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type { AppointmentRecord, AppointmentWrite } from './appointment.schema.js';

// The point of the location: coordinates typed as the location (AD-160) at once; an address, the one geocoded for
// that same text (AD-131).
const pointOf = (doc: AppointmentDocument) =>
  parseCoordinates(doc.location ?? '') ??
  (doc.coordinates && doc.coordinates.address === doc.location
    ? { lat: doc.coordinates.lat, lng: doc.coordinates.lng }
    : undefined);

const toRecord = (doc: AppointmentDocument): AppointmentRecord => ({
  id: doc._id.toString(),
  type: doc.type,
  title: doc.title,
  start: doc.start,
  end: doc.end,
  location: doc.location,
  caseId: doc.Case?.toString(),
  status: doc.status,
  origin: doc.origin,
  notes: doc.notes,
  reason: doc.reason,
  coordinates: pointOf(doc),
  notices: (doc.notices ?? []).map((notice) => ({
    userId: notice.User.toString(),
    at: notice.at,
    recipients: notice.recipients,
  })),
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const toDocumentFields = ({ caseId, reason, ...data }: AppointmentWrite) => {
  const fields: Record<string, unknown> = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
  if (caseId !== undefined) fields.Case = caseId;
  if (reason) fields.reason = reason;
  return fields;
};

export const createAppointment = async (tenantId: string, data: AppointmentWrite): Promise<AppointmentRecord> =>
  withDbTiming('agenda.createAppointment', async () => {
    const doc = await Appointment.create({ Tenant: tenantId, ...toDocumentFields(data) });
    return toRecord(doc);
  });

export const findById = async (tenantId: string, id: string): Promise<AppointmentRecord | null> =>
  withDbTiming('agenda.findById', async () => {
    const doc = await Appointment.findOne(tenantScoped({ Tenant: tenantId, _id: id })).lean();
    return doc ? toRecord(doc) : null;
  });

export const updateAppointment = async (
  tenantId: string,
  id: string,
  data: AppointmentWrite,
): Promise<AppointmentRecord | null> =>
  withDbTiming('agenda.updateAppointment', async () => {
    const doc = await Appointment.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: id }),
      { $set: toDocumentFields(data), ...(data.reason === null ? { $unset: { reason: 1 } } : {}) },
      {
        returnDocument: 'after',
      },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

export const deleteAppointment = async (tenantId: string, id: string): Promise<{ id: string; title: string } | null> =>
  withDbTiming('agenda.deleteAppointment', async () => {
    const removed = await Appointment.findOneAndDelete(tenantScoped({ Tenant: tenantId, _id: id }), {
      projection: { title: 1 },
    }).lean();
    return removed ? { id: removed._id.toString(), title: removed.title } : null;
  });

// Everything that touches the range: starts before the end and ends after the start.
export const listInRange = async (
  tenantId: string,
  range: { from: Date; to: Date; type?: AppointmentType; caseId?: string },
): Promise<AppointmentRecord[]> =>
  withDbTiming('agenda.listInRange', async () => {
    const docs = await Appointment.find(
      tenantScoped({
        Tenant: tenantId,
        start: { $lt: range.to },
        end: { $gt: range.from },
        ...(range.type ? { type: range.type } : {}),
        ...(range.caseId ? { Case: range.caseId } : {}),
      }),
    )
      .sort({ start: 1 })
      .limit(500)
      .lean();
    return docs.map(toRecord);
  });

export const listUpcoming = async (
  tenantId: string,
  options: { now: Date; limit: number; caseId?: string },
): Promise<AppointmentRecord[]> =>
  withDbTiming('agenda.listUpcoming', async () => {
    const docs = await Appointment.find(
      tenantScoped({
        Tenant: tenantId,
        status: 'scheduled' as const,
        end: { $gte: options.now },
        ...(options.caseId ? { Case: options.caseId } : {}),
      }),
    )
      .sort({ start: 1 })
      .limit(options.limit)
      .lean();
    return docs.map(toRecord);
  });

// Case sheet (with `caseId`) and data export (DOC-02, DOC-04), by start.
export const listAll = async (tenantId: string, filter: { caseId?: string } = {}): Promise<AppointmentRecord[]> =>
  withDbTiming('appointment.listAll', async () => {
    const docs = await Appointment.find(
      tenantScoped({ Tenant: tenantId, ...(filter.caseId ? { Case: filter.caseId } : {}) }),
    )
      .sort({ start: 1 })
      .lean();
    return docs.map(toRecord);
  });

// The perícia appointment created from the case (AD-169): automatic, still scheduled.
export const findCaseInspection = async (tenantId: string, caseId: string): Promise<AppointmentRecord | null> =>
  withDbTiming('appointment.findCaseInspection', async () => {
    const doc = await Appointment.findOne(
      tenantScoped({
        Tenant: tenantId,
        Case: caseId,
        type: 'inspection' as const,
        origin: 'automatic' as const,
        status: 'scheduled' as const,
      }),
    )
      .sort({ start: 1 })
      .lean();
    return doc ? toRecord(doc) : null;
  });

// Geocoding cache of the current address (AD-131).
export const setCoordinates = async (
  tenantId: string,
  id: string,
  coordinates: { lat: number; lng: number; address: string },
): Promise<AppointmentRecord | null> =>
  withDbTiming('agenda.setCoordinates', async () => {
    const doc = await Appointment.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: id }),
      { $set: { coordinates } },
      { returnDocument: 'after' },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

export const addNotice = async (
  tenantId: string,
  id: string,
  notice: { userId: string; recipients: string[] },
): Promise<AppointmentRecord | null> =>
  withDbTiming('agenda.addNotice', async () => {
    const doc = await Appointment.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: id }),
      { $push: { notices: { User: notice.userId, at: new Date(), recipients: notice.recipients } } },
      { returnDocument: 'after' },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

// Service deleted (AD-340): its appointments stay on the agenda, without the service.
export const unlinkCase = async (tenantId: string, caseId: string): Promise<void> =>
  withDbTiming('agenda.unlinkCase', async () => {
    await Appointment.updateMany(tenantScoped({ Tenant: tenantId, Case: caseId }), { $unset: { Case: 1 } });
  });
