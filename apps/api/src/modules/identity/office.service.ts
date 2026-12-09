import {
  DOCUMENT_TEXT_STYLE_DEFAULT,
  type FileUpload,
  matchesFileSignature,
  TENANT_STORAGE_QUOTA_BYTES,
  type UploadLink,
} from '@fielddesk/contracts';
import { dateInDisplayTz } from '@fielddesk/db';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import type { FileStorage } from '../../providers/file-storage.js';
import * as activityLogService from './activity-log.service.js';
import * as officeRepository from './office.repository.js';
import type {
  DocumentIdentity,
  OfficeView,
  RevenueGoalEntry,
  TenantLogo,
  UpdateOffice,
  UpdateOfficeName,
  UpdateRevenueGoal,
  UpdateScheduleNotice,
} from './office.schema.js';

const EXPORTS_SHOWN = 5;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const findOfficeOrThrow = async (tenantId: string) => {
  const tenant = await officeRepository.findOffice(tenantId);
  if (!tenant) throw new CustomError('not_found', 404);
  return tenant;
};

const requireStorage = (storage: FileStorage | undefined): FileStorage => {
  if (!storage) throw new CustomError('storage_not_configured', 503);
  return storage;
};

const currentYear = (now: Date) => Number(dateInDisplayTz(now).slice(0, 4));
const goalsOf = (goals: RevenueGoalEntry[] | undefined): RevenueGoalEntry[] =>
  (goals ?? []).map(({ year, amountCents }) => ({ year, amountCents })).sort((a, b) => b.year - a.year);

export const getOffice = async (tenantId: string, now: Date = new Date()): Promise<OfficeView> => {
  const tenant = await findOfficeOrThrow(tenantId);
  // The latest exports come from the activity log (AD-134).
  const exports = await activityLogService.latestExports(tenantId, EXPORTS_SHOWN);
  return {
    name: tenant.name,
    header: tenant.header ?? '',
    footer: tenant.footer ?? '',
    headerStyle: tenant.headerStyle ?? DOCUMENT_TEXT_STYLE_DEFAULT,
    footerStyle: tenant.footerStyle ?? DOCUMENT_TEXT_STYLE_DEFAULT,
    city: tenant.city ?? '',
    ...(tenant.logo ? { logo: `/tenant/office/logo?v=${tenant.logo.updatedAt?.getTime() ?? 0}` } : {}),
    storageBytes: tenant.storageBytes ?? 0,
    storageQuotaBytes: TENANT_STORAGE_QUOTA_BYTES,
    dataExports: exports.map((item) => ({ userName: item.userName, at: item.createdAt })),
    revenueGoals: goalsOf(tenant.revenueGoals),
    currentYear: currentYear(now),
  };
};

export const updateOffice = async (tenantId: string, data: UpdateOffice): Promise<OfficeView> => {
  await officeRepository.updateTexts(tenantId, data);
  return getOffice(tenantId);
};

export const renameOffice = async (tenantId: string, { name }: UpdateOfficeName): Promise<OfficeView> => {
  await officeRepository.updateName(tenantId, name);
  return getOffice(tenantId);
};

// The new file goes to storage first with its own key; only then the quota is reserved.
// Without quota, the new one is deleted and the current logo stays; on success, the previous one leaves storage.
export const setLogo = async (storage: FileStorage | undefined, tenantId: string, png: Buffer): Promise<OfficeView> => {
  const files = requireStorage(storage);
  if (!png.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    throw new CustomError('unsupported_file_type', 415);
  }
  const current = (await findOfficeOrThrow(tenantId)).logo as TenantLogo | undefined;
  const logo = { key: `tenants/${tenantId}/office/logo/${Date.now()}.png`, bytes: png.length };
  await files.put(logo.key, png, 'image/png');
  if (!(await officeRepository.replaceLogo(tenantId, logo, current))) {
    await files.remove(logo.key);
    throw new CustomError('storage_quota_exceeded', 422);
  }
  if (current) await files.remove(current.key);
  return getOffice(tenantId);
};

export const removeLogo = async (storage: FileStorage | undefined, tenantId: string): Promise<OfficeView> => {
  const files = requireStorage(storage);
  const current = (await findOfficeOrThrow(tenantId)).logo as TenantLogo | undefined;
  if (current) {
    await officeRepository.removeLogo(tenantId, current);
    await files.remove(current.key);
  }
  return getOffice(tenantId);
};

export const getLogo = async (storage: FileStorage | undefined, tenantId: string): Promise<Buffer> => {
  const logo = (await findOfficeOrThrow(tenantId)).logo;
  const bytes = logo && storage ? await storage.get(logo.key) : null;
  if (!bytes) throw new CustomError('not_found', 404);
  return bytes;
};

// For the PDFs (AD-121): without a logo, or without storage configured, the [LOGO] marker is dropped.
export const getDocumentIdentity = async (
  storage: FileStorage | undefined,
  tenantId: string,
): Promise<DocumentIdentity> => {
  const tenant = await findOfficeOrThrow(tenantId);
  const bytes = tenant.logo && storage ? await storage.get(tenant.logo.key) : null;
  return {
    name: tenant.name,
    ...(tenant.header ? { header: tenant.header } : {}),
    ...(tenant.footer ? { footer: tenant.footer } : {}),
    headerStyle: tenant.headerStyle ?? DOCUMENT_TEXT_STYLE_DEFAULT,
    footerStyle: tenant.footerStyle ?? DOCUMENT_TEXT_STYLE_DEFAULT,
    ...(tenant.city ? { city: tenant.city } : {}),
    ...(bytes ? { logoDataUrl: `data:image/png;base64,${bytes.toString('base64')}` } : {}),
  };
};

// File quota for other modules (inspection media, AD-129): reserve before saving
// the reference and give back when the file is deleted.
export const reserveFile = async (tenantId: string, bytes: number): Promise<void> => {
  if (!(await officeRepository.reserveBytes(tenantId, bytes))) throw new CustomError('storage_quota_exceeded', 422);
};

export const returnFile = (tenantId: string, bytes: number) => officeRepository.returnBytes(tenantId, bytes);

// Direct upload (AD-334): the link lives 15 min; the pending one a bit longer, so a late upload is not settled mid-way.
const PENDING_UPLOAD_MS = 30 * 60 * 1000;

const dropPendingUpload = async (files: FileStorage, tenantId: string, key: string): Promise<void> => {
  const pending = await officeRepository.takePendingUpload(tenantId, key);
  if (!pending) return;
  await files.remove(key);
  await returnFile(tenantId, pending.bytes);
};

// Asks the link of a file the browser sends straight to the bucket. First settles the office's expired uploads
// (file left over deleted, quota back), then reserves the quota of this one. The same key again only signs again;
// the same key with another type or size starts over.
export const startUpload = async (
  storage: FileStorage | undefined,
  tenantId: string,
  { key, mime, bytes }: FileUpload & { key: string },
  now: Date = new Date(),
): Promise<UploadLink> => {
  const files = requireStorage(storage);
  for (const expired of await officeRepository.expiredPendingUploads(tenantId, now)) {
    await dropPendingUpload(files, tenantId, expired.key);
  }
  const expiresAt = new Date(now.getTime() + PENDING_UPLOAD_MS);
  const pending = await officeRepository.findPendingUpload(tenantId, key);
  if (pending && pending.mime === mime && pending.bytes === bytes) {
    await officeRepository.extendPendingUpload(tenantId, key, expiresAt);
  } else {
    if (pending) await dropPendingUpload(files, tenantId, key);
    await reserveFile(tenantId, bytes);
    // Two requests at once for the same key: only one reservation stays.
    if (!(await officeRepository.createPendingUpload(tenantId, { key, mime, bytes, expiresAt }))) {
      await returnFile(tenantId, bytes);
    }
  }
  return files.signUpload(key, mime, bytes);
};

// Confirms the upload by reading the start of the file in the bucket: real size, stored type and the first bytes
// of the format. Not there yet → 409 (the browser may send again with the same link). Different → the file
// leaves, the quota comes back, 422. Matching → the reserved quota now belongs to the file the caller records.
export const finishUpload = async (
  storage: FileStorage | undefined,
  tenantId: string,
  key: string,
): Promise<{ bytes: number; mime: string }> => {
  const files = requireStorage(storage);
  const pending = await officeRepository.findPendingUpload(tenantId, key);
  if (!pending) throw new CustomError('not_found', 404);
  const file = await files.peek(key);
  if (!file) throw new CustomError('upload_not_received', 409);
  if (
    file.bytes !== pending.bytes ||
    file.contentType !== pending.mime ||
    !matchesFileSignature(pending.mime, file.head)
  ) {
    await dropPendingUpload(files, tenantId, key);
    throw new CustomError('upload_mismatch', 422);
  }
  if (!(await officeRepository.takePendingUpload(tenantId, key))) throw new CustomError('not_found', 404);
  return { bytes: pending.bytes, mime: pending.mime };
};

// Template of the schedule notice to the parties (AD-131); with no saved template, the default applies.
export const DEFAULT_SCHEDULE_NOTICE: UpdateScheduleNotice = {
  subject: 'Aviso de agendamento: [TIPO_EVENTO] - Processo [NUMERO_PROCESSO]',
  body: [
    'Prezados,',
    '',
    'Informo que a [TIPO_EVENTO] do processo [NUMERO_PROCESSO] ([VARA], [COMARCA]) está marcada para [DATA], às [HORA], no endereço [ENDERECO].',
    '',
    'Peço a presença das partes e dos assistentes técnicos, com os documentos pertinentes.',
    '',
    'Atenciosamente,',
    '[NOME_PERITO]',
  ].join('\n'),
};

export const getScheduleNotice = async (tenantId: string): Promise<UpdateScheduleNotice> =>
  (await findOfficeOrThrow(tenantId)).scheduleNotice ?? DEFAULT_SCHEDULE_NOTICE;

export const updateScheduleNotice = async (tenantId: string, notice: UpdateScheduleNotice) => {
  await officeRepository.setScheduleNotice(tenantId, notice);
  return getScheduleNotice(tenantId);
};

// Revenue goals of the office (MRA-01, AD-259), for finance to measure the realized against; `year` defaults to the
// current one in the display time zone.
export const getRevenueGoals = async (
  tenantId: string,
  now: Date = new Date(),
): Promise<{ currentYear: number; goals: RevenueGoalEntry[] }> => ({
  currentYear: currentYear(now),
  goals: goalsOf((await findOfficeOrThrow(tenantId)).revenueGoals),
});

export const setRevenueGoal = async (
  tenantId: string,
  { year, amountCents }: UpdateRevenueGoal,
): Promise<OfficeView> => {
  await officeRepository.setRevenueGoal(tenantId, year, amountCents);
  return getOffice(tenantId);
};
