import type { ZodType } from 'zod';
import { acceptInviteSchema } from './schemas/acceptInvite.schema.js';
import {
  accessKeyRequestSchema,
  accessKeyVerifySchema,
  officeNameSchema,
  passkeyRegisterOptionsSchema,
  passkeyResponseSchema,
  signupSchema,
  tenantDocumentSchema,
} from './schemas/access.schema.js';
import { practiceSchema, updateAvatarSchema, updateProfileSchema } from './schemas/account.schema.js';
import { listActivityLogQuerySchema } from './schemas/activityLog.schema.js';
import { createAppointmentSchema, updateAppointmentSchema } from './schemas/appointment.schema.js';
import { billingPaymentQuerySchema, billingPaySchema } from './schemas/billing.schema.js';
import {
  calendarLinkCodeSchema,
  calendarLinkStateSchema,
  calendarLinkStatusSchema,
} from './schemas/calendar-link.schema.js';
import {
  caseContractorSchema,
  caseInspectionSchema,
  casePaymentSchema,
  createCaseFieldsSchema,
  createCaseSchema,
  createMovementSchema,
  processNumberSchema,
  updateCaseSchema,
} from './schemas/case.schema.js';
import { contactMessageSchema } from './schemas/contactMessage.schema.js';
import {
  courtDivisionNoteSchema,
  courtDivisionVoteSchema,
  createCourtDivisionSchema,
  updateCourtDivisionSchema,
} from './schemas/court-division.schema.js';
import { createInviteSchema } from './schemas/createInvite.schema.js';
import { calendarDateSchema, wallTimeSchema } from './schemas/date.schema.js';
import {
  documentTextStyleSchema,
  fileUploadSchema,
  financeReportQuerySchema,
  serviceOrderSettingsSchema,
  updateOfficeNameSchema,
  updateOfficeSchema,
  updateRevenueGoalSchema,
  updateScheduleNoticeSchema,
} from './schemas/document.schema.js';
import { feedbackSchema } from './schemas/feedback.schema.js';
import { idSchema } from './schemas/id.schema.js';
import {
  inspectionDataSchema,
  mediaIdSchema,
  saveInspectionSchema,
  updateMediaSchema,
} from './schemas/inspection.schema.js';
import { inviteTokenParamSchema } from './schemas/inviteToken.schema.js';
import { listStatsSchema } from './schemas/listStats.schema.js';
import {
  createNotificationSchema,
  notificationPreferencesSchema,
  pushSubscriptionSchema,
  pushUnsubscribeSchema,
  rejectSuggestionSchema,
  updateNotificationSchema,
} from './schemas/notification.schema.js';
import {
  casePartyInputSchema,
  creaSchema,
  createPartySchema,
  documentSchema,
  emailSchema,
  oabSchema,
  phoneSchema,
  updatePartySchema,
} from './schemas/party.schema.js';
import { memberActiveSchema, permissionsSchema, updateMemberSchema } from './schemas/permission.schema.js';
import { closeLeadSchema, prospectAreaSchema, updateLeadSchema } from './schemas/prospecting.schema.js';
import { provisionTenantSchema } from './schemas/provisionTenant.schema.js';
import {
  addReportSectionSchema,
  chooseReportSectionsSchema,
  completeReportSchema,
  createReportSchema,
  createTemplateSchema,
  moveSectionSchema,
  reportLayoutSchema,
  signatorySchema,
  templateIdSchema,
  templateSectionSchema,
  updateReportSectionSchema,
  updateTemplateSchema,
} from './schemas/report.schema.js';
import {
  createInstallmentSchema,
  createTransactionSchema,
  updateTransactionSchema,
} from './schemas/transaction.schema.js';

export const TENANT_FORBIDDEN_KEYS = [
  'tenant',
  'tenantid',
  'tenant_id',
  'orgid',
  'org_id',
  'clinic',
  'company',
] as const;

// Every Zod schema exported from a *.schema.ts goes here: the structural test
// (tests/structural/schema-registry.structural.test.ts) scans the repo, fails on a
// forgotten schema and ensures none accepts a tenant key (AD-010).
export const schemaRegistry: ReadonlyArray<{ name: string; schema: ZodType }> = [
  { name: 'provisionTenantSchema', schema: provisionTenantSchema },
  { name: 'createInviteSchema', schema: createInviteSchema },
  { name: 'acceptInviteSchema', schema: acceptInviteSchema },
  { name: 'updateProfileSchema', schema: updateProfileSchema },
  { name: 'practiceSchema', schema: practiceSchema },
  { name: 'updateAvatarSchema', schema: updateAvatarSchema },
  { name: 'accessKeyRequestSchema', schema: accessKeyRequestSchema },
  { name: 'officeNameSchema', schema: officeNameSchema },
  { name: 'accessKeyVerifySchema', schema: accessKeyVerifySchema },
  { name: 'passkeyRegisterOptionsSchema', schema: passkeyRegisterOptionsSchema },
  { name: 'passkeyResponseSchema', schema: passkeyResponseSchema },
  { name: 'signupSchema', schema: signupSchema },
  { name: 'tenantDocumentSchema', schema: tenantDocumentSchema },
  { name: 'billingPaySchema', schema: billingPaySchema },
  { name: 'billingPaymentQuerySchema', schema: billingPaymentQuerySchema },
  { name: 'contactMessageSchema', schema: contactMessageSchema },
  { name: 'feedbackSchema', schema: feedbackSchema },
  { name: 'idSchema', schema: idSchema },
  { name: 'inviteTokenParamSchema', schema: inviteTokenParamSchema },
  { name: 'listStatsSchema', schema: listStatsSchema },
  { name: 'calendarDateSchema', schema: calendarDateSchema },
  { name: 'wallTimeSchema', schema: wallTimeSchema },
  { name: 'processNumberSchema', schema: processNumberSchema },
  { name: 'createCaseSchema', schema: createCaseSchema },
  { name: 'createCaseFieldsSchema', schema: createCaseFieldsSchema },
  { name: 'caseInspectionSchema', schema: caseInspectionSchema },
  { name: 'caseContractorSchema', schema: caseContractorSchema },
  { name: 'casePaymentSchema', schema: casePaymentSchema },
  { name: 'updateCaseSchema', schema: updateCaseSchema },
  { name: 'createMovementSchema', schema: createMovementSchema },
  { name: 'documentTextStyleSchema', schema: documentTextStyleSchema },
  { name: 'fileUploadSchema', schema: fileUploadSchema },
  { name: 'updateOfficeSchema', schema: updateOfficeSchema },
  { name: 'updateOfficeNameSchema', schema: updateOfficeNameSchema },
  { name: 'serviceOrderSettingsSchema', schema: serviceOrderSettingsSchema },
  { name: 'financeReportQuerySchema', schema: financeReportQuerySchema },
  { name: 'documentSchema', schema: documentSchema },
  { name: 'oabSchema', schema: oabSchema },
  { name: 'creaSchema', schema: creaSchema },
  { name: 'emailSchema', schema: emailSchema },
  { name: 'phoneSchema', schema: phoneSchema },
  { name: 'prospectAreaSchema', schema: prospectAreaSchema },
  { name: 'updateLeadSchema', schema: updateLeadSchema },
  { name: 'closeLeadSchema', schema: closeLeadSchema },
  { name: 'createPartySchema', schema: createPartySchema },
  { name: 'updatePartySchema', schema: updatePartySchema },
  { name: 'casePartyInputSchema', schema: casePartyInputSchema },
  { name: 'createTemplateSchema', schema: createTemplateSchema },
  { name: 'updateTemplateSchema', schema: updateTemplateSchema },
  { name: 'templateSectionSchema', schema: templateSectionSchema },
  { name: 'moveSectionSchema', schema: moveSectionSchema },
  { name: 'createReportSchema', schema: createReportSchema },
  { name: 'courtDivisionNoteSchema', schema: courtDivisionNoteSchema },
  { name: 'courtDivisionVoteSchema', schema: courtDivisionVoteSchema },
  { name: 'createCourtDivisionSchema', schema: createCourtDivisionSchema },
  { name: 'updateCourtDivisionSchema', schema: updateCourtDivisionSchema },
  { name: 'chooseReportSectionsSchema', schema: chooseReportSectionsSchema },
  { name: 'updateReportSectionSchema', schema: updateReportSectionSchema },
  { name: 'addReportSectionSchema', schema: addReportSectionSchema },
  { name: 'reportLayoutSchema', schema: reportLayoutSchema },
  { name: 'signatorySchema', schema: signatorySchema },
  { name: 'templateIdSchema', schema: templateIdSchema },
  { name: 'completeReportSchema', schema: completeReportSchema },
  { name: 'createNotificationSchema', schema: createNotificationSchema },
  { name: 'updateNotificationSchema', schema: updateNotificationSchema },
  { name: 'rejectSuggestionSchema', schema: rejectSuggestionSchema },
  { name: 'notificationPreferencesSchema', schema: notificationPreferencesSchema },
  { name: 'pushSubscriptionSchema', schema: pushSubscriptionSchema },
  { name: 'pushUnsubscribeSchema', schema: pushUnsubscribeSchema },
  { name: 'createAppointmentSchema', schema: createAppointmentSchema },
  { name: 'updateAppointmentSchema', schema: updateAppointmentSchema },
  { name: 'calendarLinkStatusSchema', schema: calendarLinkStatusSchema },
  { name: 'calendarLinkStateSchema', schema: calendarLinkStateSchema },
  { name: 'calendarLinkCodeSchema', schema: calendarLinkCodeSchema },
  { name: 'createTransactionSchema', schema: createTransactionSchema },
  { name: 'updateTransactionSchema', schema: updateTransactionSchema },
  { name: 'createInstallmentSchema', schema: createInstallmentSchema },
  { name: 'updateScheduleNoticeSchema', schema: updateScheduleNoticeSchema },
  { name: 'updateRevenueGoalSchema', schema: updateRevenueGoalSchema },
  { name: 'mediaIdSchema', schema: mediaIdSchema },
  { name: 'inspectionDataSchema', schema: inspectionDataSchema },
  { name: 'saveInspectionSchema', schema: saveInspectionSchema },
  { name: 'updateMediaSchema', schema: updateMediaSchema },
  { name: 'permissionsSchema', schema: permissionsSchema },
  { name: 'updateMemberSchema', schema: updateMemberSchema },
  { name: 'memberActiveSchema', schema: memberActiveSchema },
  { name: 'listActivityLogQuerySchema', schema: listActivityLogQuerySchema },
];
