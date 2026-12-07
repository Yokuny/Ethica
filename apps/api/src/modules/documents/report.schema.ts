import type {
  AddReportSection,
  ChooseReportSections,
  CompleteReport,
  CreateReport,
  CreateTemplate,
  MoveSection,
  ReportLayout,
  ReportStatus,
  ReportType,
  ReportVariable,
  ReportVariant,
  TemplateArea,
  TemplateSection,
  UpdateReportSection,
  UpdateTemplate,
} from '@fielddesk/contracts';
import {
  addReportSectionSchema,
  chooseReportSectionsSchema,
  completeReportSchema,
  createReportSchema,
  createTemplateSchema,
  fileUploadSchema,
  idSchema,
  mediaIdSchema,
  moveSectionSchema,
  REPORT_LIST_SORTS,
  REPORT_STATUS,
  REPORT_TYPES,
  reportLayoutSchema,
  SORT_ORDERS,
  templateIdSchema,
  templateSectionSchema,
  updateReportSectionSchema,
  updateTemplateSchema,
} from '@fielddesk/contracts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { FileStorage } from '../../providers/file-storage.js';
import type { PdfRenderer } from '../../providers/pdf-renderer.js';
import type { CaseRecord } from '../case/case.schema.js';
import type { AccountView } from '../identity/account.schema.js';
import type { DocumentIdentity } from '../identity/office.schema.js';

export type {
  AddReportSection,
  ChooseReportSections,
  CompleteReport,
  CreateReport,
  CreateTemplate,
  MoveSection,
  ReportStatus,
  TemplateSection,
  UpdateReportSection,
  UpdateTemplate,
};
export {
  addReportSectionSchema,
  chooseReportSectionsSchema,
  completeReportSchema,
  createReportSchema,
  createTemplateSchema,
  moveSectionSchema,
  reportLayoutSchema,
  templateSectionSchema,
  updateReportSectionSchema,
  updateTemplateSchema,
};

// The default template has a fixed id (AD-126); the office one, an ObjectId.

export const templateIdParamSchema = z.object({ id: templateIdSchema }).strict();
export const templateSectionParamSchema = z.object({ id: templateIdSchema, sectionId: idSchema }).strict();
export const reportIdParamSchema = z.object({ id: idSchema }).strict();
export const reportSectionParamSchema = z.object({ id: idSchema, sectionId: idSchema }).strict();
export const reportMediaParamSchema = z.object({ id: idSchema, mediaId: mediaIdSchema }).strict();

// Preview (LMO-04): the PDF also leaves with pending markers, which stay visible in the text.
// Attached PDF (ANL-02) and draft photos (LMO-05) go straight to the bucket (AD-334): link with type and size,
// then the confirmation; the attached one is confirmed with its service and name.
export type { FileUpload, UploadLink } from '@fielddesk/contracts';
export { fileUploadSchema };
export const attachReportParamSchema = z.object({ uploadId: z.uuid() }).strict();
export const attachReportSchema = z
  .object({
    caseId: idSchema,
    name: z.string().trim().min(1).max(200),
    recordDelivery: z.boolean().optional(),
  })
  .strict();
export type AttachReport = z.infer<typeof attachReportSchema>;
// The link of an attached PDF already names its service: the file goes to the service folder (AD-340).
export const attachedReportUploadSchema = fileUploadSchema.extend({ caseId: idSchema }).strict();
export type AttachedReportUpload = z.infer<typeof attachedReportUploadSchema>;

// Template imported from a PDF or Word file sent in the body (BIB-04).
export const importTemplateQuerySchema = createTemplateSchema.pick({ name: true, type: true, area: true }).strict();
export type ImportTemplateQuery = z.infer<typeof importTemplateQuerySchema>;

export const reportPdfQuerySchema = z.object({ preview: z.enum(['true']).optional() }).strict();
export type ReportPdfQuery = z.infer<typeof reportPdfQuerySchema>;

export const listTemplatesQuerySchema = z.object({ type: z.enum(REPORT_TYPES).optional() }).strict();
export type ListTemplatesQuery = z.infer<typeof listTemplatesQuerySchema>;

export const listReportsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(REPORT_STATUS).optional(),
    caseId: idSchema.optional(),
    // Column click (AD-192); without it, the last change first.
    sort: z.enum(REPORT_LIST_SORTS).default('updatedAt'),
    order: z.enum(SORT_ORDERS).default('desc'),
  })
  .strict();
export type ListReportsQuery = z.infer<typeof listReportsQuerySchema>;

export type ReportRouterDeps = { validToken: RequestHandler; pdf: PdfRenderer; storage?: FileStorage };

export type TemplateSectionRecord = TemplateSection & { id: string };

export type TemplateRecord = {
  id: string;
  name: string;
  details?: string;
  // Area of practice (AD-204).
  area?: TemplateArea;
  type: ReportType;
  // Default library template: read-only, clonable (AD-126).
  isDefault: boolean;
  sections: TemplateSectionRecord[];
  layout: ReportLayout;
  updatedAt?: Date;
};

// New office template: blank, cloned, imported (BIB-04) or saved from a report (AD-170).
export type TemplateInput = Pick<TemplateRecord, 'name' | 'details' | 'area' | 'type' | 'layout'> & {
  sections: TemplateSection[];
};

export type TemplateSummary = Omit<TemplateRecord, 'sections' | 'layout'> & { totalSections: number };

export type ReportSectionRecord = {
  id: string;
  templateSectionId?: string;
  title: string;
  level: number;
  titleOnly: boolean;
  pageBreak: boolean;
  unnumbered: boolean;
  included: boolean;
  variant: ReportVariant;
  html: string;
};

export type ReportSectionWrite = Omit<ReportSectionRecord, 'id'>;

// Photo sent in the report (LMO-05): the storage key stays on the server.
export type ReportMediaWrite = { id: string; key: string; bytes: number; mime: string; createdAt: Date };

// Attached PDF (ANL-02), with the storage key.
export type ReportFileWrite = { key: string; name: string; bytes: number };

// Markers without a value by section (AD-126): they block export and completion.
export type ReportIssue = { sectionId: string; variables: ReportVariable[] };

export type ReportRecord = {
  id: string;
  caseId: string;
  // Enriched by the service; missing if the case no longer exists.
  caseNumber?: string;
  // Court, division and the names of the parties (without lawyers) of each side, also enriched by the service.
  court?: string;
  division?: string;
  plaintiff?: string;
  defendant?: string;
  // Last user who wrote in the report; missing in reports saved before AD-175.
  updatedById?: string;
  // Technical responsible who signs (NLA-02); missing = whoever created the report.
  signatoryId?: string;
  type: ReportType;
  status: ReportStatus;
  title: string;
  templateId?: string;
  templateName: string;
  sections: ReportSectionRecord[];
  layout: ReportLayout;
  issues: ReportIssue[];
  // PDF made outside the Field Desk (ANL-02); the storage key stays on the server.
  file?: { name: string; bytes: number };
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type ReportListItem = Omit<ReportRecord, 'sections' | 'issues' | 'layout'> & {
  totalSections: number;
  // Name of `updatedById`, enriched by the service in the list.
  updatedByName?: string;
};

export type ReportCreateInput = {
  tenantId: string;
  caseId: string;
  userId: string;
  signatoryId?: string;
  type: ReportType;
  title: string;
  templateId?: string;
  templateName: string;
  sections: ReportSectionWrite[];
  layout: ReportLayout;
  // Attached PDF (ANL-02): born completed at `completedAt`.
  file?: ReportFileWrite;
  completedAt?: Date;
};

// New list of sections (LMO-01): a kept section carries its `id`; a new one does not.
export type ReportSectionsReplace = {
  templateId: string;
  templateName: string;
  sections: Array<ReportSectionWrite & { id?: string }>;
};

// Reading of the full process (LMO-03, AD-152).
export type ProcessQuestionSide = 'plaintiff' | 'defendant' | 'court';
export type ProcessExtraction = {
  questions: Record<ProcessQuestionSide, string[]>;
  labor: { hireDate?: string; terminationDate?: string; claimantJob?: string; location?: string };
  claims: string[];
  agents: string[];
};
// What was not found, as translation keys of the screen.
export type ProcessMissing =
  | 'plaintiff_questions'
  | 'defendant_questions'
  | 'court_questions'
  | 'hiring_date'
  | 'termination_date'
  | 'claimant_job'
  | 'initial_claims'
  // Questions found, but the report has no "Quesitos …" section to receive them.
  | 'questions_section';
export type ProcessFill = { report: ReportRecord; labor: ProcessExtraction['labor']; missing: ProcessMissing[] };

// What PDF and Word receive: sections with the variables resolved again (AD-126).
export type ReportExportData = {
  report: ReportRecord;
  legalCase: CaseRecord;
  identity: DocumentIdentity;
  expert: AccountView;
  values: Partial<Record<ReportVariable, string>>;
  // Photo `src` in the HTML → bytes (AD-129); a photo that is gone is left out and the `img` is dropped.
  photos: Record<string, { body: Buffer; mime: string }>;
  generatedAt: Date;
};
