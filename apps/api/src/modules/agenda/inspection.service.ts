import { INSPECTION_EMPTY_DATA, INSPECTION_MEDIA_LIMITS, REPORT_IMG_SRC, type UploadLink } from '@fielddesk/contracts';
import { CustomError, KeyedError } from '../../middlewares/error-handler.middleware.js';
import type { FileStorage } from '../../providers/file-storage.js';
import * as caseService from '../case/case.service.js';
import * as officeService from '../identity/office.service.js';
import type { AppointmentRecord, UpdateAppointment } from './appointment.schema.js';
import * as appointmentService from './appointment.service.js';
import * as inspectionRepository from './inspection.repository.js';
import type {
  DayInspection,
  FieldCase,
  InspectionPeriodQuery,
  InspectionRecord,
  MediaConfirm,
  MediaRecord,
  MediaUpload,
  SaveInspection,
} from './inspection.schema.js';

// Another save got there first (AD-128): the controller returns 409 with the server version.
export class InspectionConflictError extends KeyedError {
  constructor(readonly current: InspectionRecord) {
    super('inspection_conflict');
  }
}

const empty = (appointment: AppointmentRecord): InspectionRecord => ({
  appointmentId: appointment.id,
  caseId: appointment.caseId,
  version: 0,
  data: INSPECTION_EMPTY_DATA,
  media: [],
});

const requireStorage = (storage: FileStorage | undefined): FileStorage => {
  if (!storage) throw new CustomError('storage_not_configured', 503);
  return storage;
};

const nextDay = (date: string): string => {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
};

const fieldCases = async (tenantId: string, ids: string[]): Promise<Map<string, FieldCase>> => {
  const summaries = await caseService.findSummariesByIds(tenantId, ids);
  return new Map([...summaries].map(([id, summary]) => [id, { id, ...summary }]));
};

// CAM-01, CPE-01: everything of the period (by date and time) with each appointment's record, for the phone to keep.
export const listPeriod = async (
  tenantId: string,
  { from, to, type }: InspectionPeriodQuery,
): Promise<DayInspection[]> => {
  const appointments = await appointmentService.listAppointments(tenantId, { from, to: nextDay(to), type });
  const [inspections, cases] = await Promise.all([
    inspectionRepository.findByAppointments(
      tenantId,
      appointments.map((appointment) => appointment.id),
    ),
    fieldCases(tenantId, [...new Set(appointments.flatMap((c) => (c.caseId ? [c.caseId] : [])))]),
  ]);
  return appointments.map((appointment) => {
    const legalCase = appointment.caseId ? cases.get(appointment.caseId) : undefined;
    return {
      appointment,
      ...(legalCase ? { legalCase } : {}),
      inspection: inspections.get(appointment.id) ?? empty(appointment),
    };
  });
};

export const getInspection = async (tenantId: string, appointmentId: string): Promise<DayInspection> => {
  const appointment = await appointmentService.getAppointment(tenantId, appointmentId);
  const [inspection, cases] = await Promise.all([
    inspectionRepository.findByAppointment(tenantId, appointmentId),
    fieldCases(tenantId, appointment.caseId ? [appointment.caseId] : []),
  ]);
  const legalCase = appointment.caseId ? cases.get(appointment.caseId) : undefined;
  return { appointment, ...(legalCase ? { legalCase } : {}), inspection: inspection ?? empty(appointment) };
};

// An inspection only exists on an appointment linked to a service (AD-340): its files live in the service folder.
const caseOf = (appointment: AppointmentRecord): string => {
  if (!appointment.caseId) throw new CustomError('inspection_requires_case', 422);
  return appointment.caseId;
};

const caseFolder = (tenantId: string, caseId: string, appointmentId: string) =>
  `tenants/${tenantId}/cases/${caseId}/inspections/${appointmentId}/`;

// CAM-02 and CAM-05: saves the whole form only over the version the device knew.
export const saveInspection = async (
  tenantId: string,
  appointmentId: string,
  { version, data }: SaveInspection,
): Promise<InspectionRecord> => {
  const appointment = await appointmentService.getAppointment(tenantId, appointmentId);
  const saved = await inspectionRepository.save(tenantId, appointmentId, caseOf(appointment), version, data);
  if (saved) return saved;
  throw new InspectionConflictError(
    (await inspectionRepository.findByAppointment(tenantId, appointmentId)) ?? empty(appointment),
  );
};

const mediaKey = (tenantId: string, appointment: AppointmentRecord, mediaId: string) =>
  `${caseFolder(tenantId, caseOf(appointment), appointment.id)}${mediaId}`;

// CAM-03/06/07, AD-334: the device sends the file straight to the bucket. The id comes from the device (AD-128):
// asking the link of a media already saved answers `done`, and confirming it again returns it as it is.
export const startMedia = async (
  storage: FileStorage | undefined,
  tenantId: string,
  appointmentId: string,
  mediaId: string,
  { type, mime, bytes }: MediaUpload,
): Promise<UploadLink | { done: true }> => {
  const limit = INSPECTION_MEDIA_LIMITS[type];
  if (!limit.mimes.includes(mime)) throw new CustomError('unsupported_file_type', 415, mime);
  if (bytes > limit.maxBytes) throw new CustomError('file_too_large', 413);
  const appointment = await appointmentService.getAppointment(tenantId, appointmentId);
  const key = mediaKey(tenantId, appointment, mediaId);
  const current = await inspectionRepository.findByAppointment(tenantId, appointmentId);
  if (current?.media.some((media) => media.id === mediaId)) return { done: true };
  if ((current?.media.filter((media) => media.type === type).length ?? 0) >= limit.maxByInspection) {
    throw new CustomError('media_limit_reached', 422);
  }
  return officeService.startUpload(storage, tenantId, { key, mime, bytes });
};

export const confirmMedia = async (
  storage: FileStorage | undefined,
  tenantId: string,
  appointmentId: string,
  mediaId: string,
  { type, caption }: MediaConfirm,
): Promise<MediaRecord> => {
  const appointment = await appointmentService.getAppointment(tenantId, appointmentId);
  const current = await inspectionRepository.findByAppointment(tenantId, appointmentId);
  const existing = current?.media.find((media) => media.id === mediaId);
  if (existing) return existing;
  const key = mediaKey(tenantId, appointment, mediaId);
  const { bytes, mime } = await officeService.finishUpload(storage, tenantId, key);
  if (!INSPECTION_MEDIA_LIMITS[type].mimes.includes(mime)) {
    await requireStorage(storage).remove(key);
    await officeService.returnFile(tenantId, bytes);
    throw new CustomError('unsupported_file_type', 415, mime);
  }
  const media = { id: mediaId, type, key, bytes, mime, ...(caption ? { caption } : {}), createdAt: new Date() };
  try {
    if (!(await inspectionRepository.addMedia(tenantId, appointmentId, appointment.caseId, media))) {
      // Another confirmation of the same id won the race: the file is the same, only the reservation is left over.
      await officeService.returnFile(tenantId, bytes);
    }
  } catch (error) {
    await requireStorage(storage).remove(key);
    await officeService.returnFile(tenantId, bytes);
    throw error;
  }
  const { key: _key, ...record } = media;
  return record;
};

// Bytes of the media, for the PDFs that embed it (AD-129, AD-239).
export const getMedia = async (
  storage: FileStorage | undefined,
  tenantId: string,
  appointmentId: string,
  mediaId: string,
): Promise<{ body: Buffer; mime: string }> => {
  const media = await inspectionRepository.findMedia(tenantId, appointmentId, mediaId);
  const body = media && storage ? await storage.get(media.key) : null;
  if (!media || !body) throw new CustomError('not_found', 404);
  return { body, mime: media.mime };
};

// Signed link of the media (AD-334): the screens keep the API address, which redirects to it.
export const mediaLink = async (
  storage: FileStorage | undefined,
  tenantId: string,
  appointmentId: string,
  mediaId: string,
): Promise<string> => {
  const media = await inspectionRepository.findMedia(tenantId, appointmentId, mediaId);
  if (!media) throw new CustomError('not_found', 404);
  return requireStorage(storage).signDownload(media.key);
};

// Report photo (AD-129): `src` stored in the HTML → bytes, only from the same tenant; `null` if it is gone.
export const readReportPhoto = async (
  storage: FileStorage | undefined,
  tenantId: string,
  src: string,
): Promise<{ body: Buffer; mime: string } | null> => {
  if (!REPORT_IMG_SRC.test(src)) return null;
  const [, , appointmentId, , mediaId] = src.split('/');
  return getMedia(storage, tenantId, appointmentId as string, mediaId as string).catch(() => null);
};

export const updateCaption = async (tenantId: string, appointmentId: string, mediaId: string, caption: string) => {
  if (!(await inspectionRepository.updateCaption(tenantId, appointmentId, mediaId, caption))) {
    throw new CustomError('not_found', 404);
  }
  return getInspection(tenantId, appointmentId);
};

// Deleting gives the quota back; a deleted signature leaves the attendee unsigned.
export const removeMedia = async (
  storage: FileStorage | undefined,
  tenantId: string,
  appointmentId: string,
  mediaId: string,
): Promise<void> => {
  const files = requireStorage(storage);
  const removida = await inspectionRepository.removeMedia(tenantId, appointmentId, mediaId);
  if (!removida) throw new CustomError('not_found', 404);
  await files.remove(removida.key);
  await officeService.returnFile(tenantId, removida.bytes);
};

// Records of the case (gallery and panel), each with its appointment.
export const listByCase = async (tenantId: string, caseId: string): Promise<DayInspection[]> => {
  const appointments = (await appointmentService.listByCase(tenantId, caseId)).reverse();
  const inspections = await inspectionRepository.findByAppointments(
    tenantId,
    appointments.map((appointment) => appointment.id),
  );
  return appointments.flatMap((appointment) => {
    const inspection = inspections.get(appointment.id);
    return inspection ? [{ appointment, inspection }] : [];
  });
};

// Report (AD-130): the most recent done inspection of the case that has a record.
export const lastDoneByCase = async (tenantId: string, caseId: string) =>
  (await listByCase(tenantId, caseId)).find(({ appointment }) => appointment.status === 'done');

// Changing the service of an appointment (AD-340): the inspection files follow it to the new service folder.
// Media under another folder (none expected) keep their key.
export const updateAppointment = async (
  storage: FileStorage | undefined,
  tenantId: string,
  id: string,
  data: UpdateAppointment,
): Promise<AppointmentRecord> => {
  const before = await appointmentService.getAppointment(tenantId, id);
  const updated = await appointmentService.updateAppointment(tenantId, id, data);
  if (!before.caseId || !updated.caseId || before.caseId === updated.caseId) return updated;
  const keys = await inspectionRepository.findMediaKeys(tenantId, id);
  if (!keys) return updated;
  const folders = { from: caseFolder(tenantId, before.caseId, id), to: caseFolder(tenantId, updated.caseId, id) };
  const moving = keys.filter((item) => item.startsWith(folders.from));
  // A move that fails midway is not healed by repeating the request (the service no longer changes).
  for (const key of moving) await requireStorage(storage).move(key, `${folders.to}${key.slice(folders.from.length)}`);
  await inspectionRepository.moveToCase(tenantId, id, updated.caseId, folders);
  return updated;
};

// Service deleted (AD-340): the inspections of its appointments leave with it and give the quota back; the files
// already left with the service folder. The appointments stay on the agenda, without the service.
export const deleteByCase = async (tenantId: string, caseId: string): Promise<void> => {
  const appointments = await appointmentService.listByCase(tenantId, caseId);
  const media = await inspectionRepository.deleteByAppointments(
    tenantId,
    appointments.map((appointment) => appointment.id),
  );
  await appointmentService.unlinkCase(tenantId, caseId);
  const bytes = media.reduce((total, item) => total + item.bytes, 0);
  if (bytes) await officeService.returnFile(tenantId, bytes);
};

// Deleting the appointment takes the record and the media, giving the quota back (AD-130).
export const removeAppointment = async (storage: FileStorage | undefined, tenantId: string, id: string) => {
  const removed = await appointmentService.deleteAppointment(tenantId, id);
  const media = await inspectionRepository.deleteByAppointment(tenantId, id);
  if (media.length) {
    await Promise.all(media.map((media) => storage?.remove(media.key)));
    await officeService.returnFile(
      tenantId,
      media.reduce((total, media) => total + media.bytes, 0),
    );
  }
  return removed;
};
