import type { ZodType } from 'zod';
import {
  appointmentIdParamSchema,
  geocodeAddressSchema,
  listAppointmentsQuerySchema,
  upcomingAppointmentsQuerySchema,
} from './agenda/appointment.schema.js';
import { listCalendarEntriesQuerySchema } from './agenda/calendar-entry.schema.js';
import { calendarEventUrlQuerySchema } from './agenda/calendar-link.schema.js';
import { feedTokenParamSchema } from './agenda/feed.schema.js';
import {
  inspectionCaseParamSchema,
  inspectionMediaParamSchema,
  inspectionParamSchema,
  inspectionPeriodQuerySchema,
  mediaConfirmSchema,
  mediaUploadSchema,
} from './agenda/inspection.schema.js';
import {
  automationCaseParamSchema,
  courtLookupQuerySchema,
  listTrackedCasesQuerySchema,
} from './automation/automation.schema.js';
import {
  attachmentConfirmParamSchema,
  attachmentConfirmSchema,
  attachmentIdParamSchema,
  caseIdParamSchema,
  listCasesQuerySchema,
  movementIdParamSchema,
} from './case/case.schema.js';
import {
  courtDivisionCitiesQuerySchema,
  courtDivisionIdParamSchema,
  courtDivisionSuggestionParamSchema,
  listCourtDivisionsQuerySchema,
} from './case/court-division.schema.js';
import { csvImportQuerySchema } from './case/import.schema.js';
import { listPartiesQuerySchema, partyIdParamSchema } from './case/party.schema.js';
import { documentCaseParamSchema } from './documents/documents.schema.js';
import {
  attachedReportUploadSchema,
  attachReportParamSchema,
  attachReportSchema,
  importTemplateQuerySchema,
  listReportsQuerySchema,
  listTemplatesQuerySchema,
  reportIdParamSchema,
  reportMediaParamSchema,
  reportPdfQuerySchema,
  reportSectionParamSchema,
  templateIdParamSchema,
  templateSectionParamSchema,
} from './documents/report.schema.js';
import { signatoryIdParamSchema } from './documents/signatory.schema.js';
import {
  categoriesQuerySchema,
  flowQuerySchema,
  installmentIdParamSchema,
  listTransactionsQuerySchema,
  revenueGoalQuerySchema,
  transactionIdParamSchema,
} from './finance/transaction.schema.js';
import { passkeyIdParamSchema } from './identity/account.schema.js';
import { listUsersQuerySchema, userDirectoryQuerySchema, userIdParamSchema } from './identity/auth.schema.js';
import { asaasPaymentSchema, asaasWebhookSchema, billingPaymentParamsSchema } from './identity/billing.schema.js';
import { inviteIdParamSchema } from './identity/invite.schema.js';
import { tenantIdParamSchema } from './identity/platform.schema.js';
import { updatePreferencesSchema } from './identity/preferences.schema.js';
import {
  acceptSuggestionSchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from './notifications/notification.schema.js';
import {
  leadParamSchema,
  linkOrganSchema,
  listAssistanceQuerySchema,
  listExpertQuerySchema,
  municipalitiesQuerySchema,
  prospectAreaIdParamSchema,
} from './prospecting/prospecting.schema.js';

// Local Zod schemas of the modules (router params/query, in
// `<entity>.schema.ts`). Same shape as the @fielddesk/contracts schemaRegistry,
// which cannot import from apps/ — schema-registry.structural validates the
// union of both.
export const apiSchemaRegistry: ReadonlyArray<{ name: string; schema: ZodType }> = [
  { name: 'tenantIdParamSchema', schema: tenantIdParamSchema },
  { name: 'listUsersQuerySchema', schema: listUsersQuerySchema },
  { name: 'userDirectoryQuerySchema', schema: userDirectoryQuerySchema },
  { name: 'userIdParamSchema', schema: userIdParamSchema },
  { name: 'inviteIdParamSchema', schema: inviteIdParamSchema },
  { name: 'passkeyIdParamSchema', schema: passkeyIdParamSchema },
  { name: 'asaasPaymentSchema', schema: asaasPaymentSchema },
  { name: 'asaasWebhookSchema', schema: asaasWebhookSchema },
  { name: 'billingPaymentParamsSchema', schema: billingPaymentParamsSchema },
  { name: 'updatePreferencesSchema', schema: updatePreferencesSchema },
  { name: 'caseIdParamSchema', schema: caseIdParamSchema },
  { name: 'listCasesQuerySchema', schema: listCasesQuerySchema },
  { name: 'csvImportQuerySchema', schema: csvImportQuerySchema },
  { name: 'listCalendarEntriesQuerySchema', schema: listCalendarEntriesQuerySchema },
  { name: 'calendarEventUrlQuerySchema', schema: calendarEventUrlQuerySchema },
  { name: 'movementIdParamSchema', schema: movementIdParamSchema },
  { name: 'attachmentIdParamSchema', schema: attachmentIdParamSchema },
  { name: 'attachmentConfirmSchema', schema: attachmentConfirmSchema },
  { name: 'attachmentConfirmParamSchema', schema: attachmentConfirmParamSchema },
  { name: 'documentCaseParamSchema', schema: documentCaseParamSchema },
  { name: 'inspectionParamSchema', schema: inspectionParamSchema },
  { name: 'inspectionMediaParamSchema', schema: inspectionMediaParamSchema },
  { name: 'inspectionCaseParamSchema', schema: inspectionCaseParamSchema },
  { name: 'inspectionPeriodQuerySchema', schema: inspectionPeriodQuerySchema },
  { name: 'mediaUploadSchema', schema: mediaUploadSchema },
  { name: 'mediaConfirmSchema', schema: mediaConfirmSchema },
  { name: 'templateIdParamSchema', schema: templateIdParamSchema },
  { name: 'templateSectionParamSchema', schema: templateSectionParamSchema },
  { name: 'reportIdParamSchema', schema: reportIdParamSchema },
  { name: 'reportSectionParamSchema', schema: reportSectionParamSchema },
  { name: 'attachReportSchema', schema: attachReportSchema },
  { name: 'attachedReportUploadSchema', schema: attachedReportUploadSchema },
  { name: 'attachReportParamSchema', schema: attachReportParamSchema },
  { name: 'importTemplateQuerySchema', schema: importTemplateQuerySchema },
  { name: 'reportPdfQuerySchema', schema: reportPdfQuerySchema },
  { name: 'reportMediaParamSchema', schema: reportMediaParamSchema },
  { name: 'listTemplatesQuerySchema', schema: listTemplatesQuerySchema },
  { name: 'listReportsQuerySchema', schema: listReportsQuerySchema },
  { name: 'signatoryIdParamSchema', schema: signatoryIdParamSchema },
  { name: 'partyIdParamSchema', schema: partyIdParamSchema },
  { name: 'courtDivisionIdParamSchema', schema: courtDivisionIdParamSchema },
  { name: 'courtDivisionSuggestionParamSchema', schema: courtDivisionSuggestionParamSchema },
  { name: 'listCourtDivisionsQuerySchema', schema: listCourtDivisionsQuerySchema },
  { name: 'courtDivisionCitiesQuerySchema', schema: courtDivisionCitiesQuerySchema },
  { name: 'listPartiesQuerySchema', schema: listPartiesQuerySchema },
  { name: 'notificationIdParamSchema', schema: notificationIdParamSchema },
  { name: 'listNotificationsQuerySchema', schema: listNotificationsQuerySchema },
  { name: 'acceptSuggestionSchema', schema: acceptSuggestionSchema },
  { name: 'automationCaseParamSchema', schema: automationCaseParamSchema },
  { name: 'courtLookupQuerySchema', schema: courtLookupQuerySchema },
  { name: 'listTrackedCasesQuerySchema', schema: listTrackedCasesQuerySchema },
  { name: 'appointmentIdParamSchema', schema: appointmentIdParamSchema },
  { name: 'geocodeAddressSchema', schema: geocodeAddressSchema },
  { name: 'listAppointmentsQuerySchema', schema: listAppointmentsQuerySchema },
  { name: 'upcomingAppointmentsQuerySchema', schema: upcomingAppointmentsQuerySchema },
  { name: 'feedTokenParamSchema', schema: feedTokenParamSchema },
  { name: 'transactionIdParamSchema', schema: transactionIdParamSchema },
  { name: 'listTransactionsQuerySchema', schema: listTransactionsQuerySchema },
  { name: 'installmentIdParamSchema', schema: installmentIdParamSchema },
  { name: 'flowQuerySchema', schema: flowQuerySchema },
  { name: 'revenueGoalQuerySchema', schema: revenueGoalQuerySchema },
  { name: 'categoriesQuerySchema', schema: categoriesQuerySchema },
  { name: 'prospectAreaIdParamSchema', schema: prospectAreaIdParamSchema },
  { name: 'linkOrganSchema', schema: linkOrganSchema },
  { name: 'municipalitiesQuerySchema', schema: municipalitiesQuerySchema },
  { name: 'listAssistanceQuerySchema', schema: listAssistanceQuerySchema },
  { name: 'listExpertQuerySchema', schema: listExpertQuerySchema },
  { name: 'leadParamSchema', schema: leadParamSchema },
];
