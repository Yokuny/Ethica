import type {
  DocumentTextStyle,
  UpdateOffice,
  UpdateOfficeName,
  UpdateRevenueGoal,
  UpdateScheduleNotice,
} from '@fielddesk/contracts';
import {
  updateOfficeNameSchema,
  updateOfficeSchema,
  updateRevenueGoalSchema,
  updateScheduleNoticeSchema,
} from '@fielddesk/contracts';
import type { RequestHandler } from 'express';
import type { FileStorage } from '../../providers/file-storage.js';

export type { UpdateOffice, UpdateOfficeName, UpdateRevenueGoal, UpdateScheduleNotice };
export { updateOfficeNameSchema, updateOfficeSchema, updateRevenueGoalSchema, updateScheduleNoticeSchema };

export type OfficeRouterDeps = { validToken: RequestHandler; storage?: FileStorage };

// Office configuration for the admin (DOC-01, DOC-04). `logo` is the versioned path
// of GET /tenant/office/logo, missing without a logo.
export type OfficeView = {
  name: string;
  header: string;
  footer: string;
  headerStyle: DocumentTextStyle;
  footerStyle: DocumentTextStyle;
  city: string;
  logo?: string;
  storageBytes: number;
  storageQuotaBytes: number;
  dataExports: Array<{ userName?: string; at: Date }>;
  // Revenue goals by year, newest first (MRA-01, AD-259), and the current year in the display time zone.
  revenueGoals: RevenueGoalEntry[];
  currentYear: number;
};

export type RevenueGoalEntry = { year: number; amountCents: number };

export type TenantLogo = { key: string; bytes: number; updatedAt?: Date };

// Identity used when generating the PDFs (AD-121): the logo already as a data URL; the style of the
// header and footer is always the office one (AD-172).
export type DocumentIdentity = {
  name: string;
  header?: string;
  footer?: string;
  headerStyle: DocumentTextStyle;
  footerStyle: DocumentTextStyle;
  city?: string;
  logoDataUrl?: string;
};
