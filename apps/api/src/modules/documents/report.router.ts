import { PDF_IMPORT_MAX_BYTES, TEMPLATE_IMPORT_MIMES, TENANT_LOGO_MAX_BYTES } from '@fielddesk/contracts';
import { Router } from 'express';
import { can } from '../../middlewares/authorization.middleware.js';
import { fileBody } from '../../middlewares/file-body.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as reportController from './report.controller.js';
import {
  addReportSectionSchema,
  attachedReportUploadSchema,
  attachReportParamSchema,
  attachReportSchema,
  chooseReportSectionsSchema,
  completeReportSchema,
  createReportSchema,
  createTemplateSchema,
  fileUploadSchema,
  importTemplateQuerySchema,
  listReportsQuerySchema,
  listTemplatesQuerySchema,
  moveSectionSchema,
  type ReportRouterDeps,
  reportIdParamSchema,
  reportLayoutSchema,
  reportMediaParamSchema,
  reportPdfQuerySchema,
  reportSectionParamSchema,
  templateIdParamSchema,
  templateSectionParamSchema,
  templateSectionSchema,
  updateReportSectionSchema,
  updateTemplateSchema,
} from './report.schema.js';
import * as signatoryController from './signatory.controller.js';
import { signatoryIdParamSchema, signatorySchema } from './signatory.schema.js';

// A template is an office default: only admin and manager edit it (AD-126).

// Reports and templates (LAU-01..03, 05, 06). Mounted on `/expert-reports`; `/templates` comes before `/:id`.
export const createReportRouter = (deps: ReportRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck];
  const providers = { pdf: deps.pdf, storage: deps.storage };
  const template = validParams(templateIdParamSchema);
  const templateSection = validParams(templateSectionParamSchema);
  const report = validParams(reportIdParamSchema);
  const reportSection = validParams(reportSectionParamSchema);

  router.get(
    '/templates',
    ...guard,
    can('report_templates', 'view'),
    validParsedQuery(listTemplatesQuerySchema),
    reportController.listTemplates,
  );
  router.post(
    '/templates',
    ...guard,
    can('report_templates', 'create'),
    validBody(createTemplateSchema),
    reportController.createTemplate,
  );
  // PDF or Word in the body (BIB-04), like the attached report (ANL-02).
  router.post(
    '/templates/file',
    ...guard,
    can('report_templates', 'create'),
    validParsedQuery(importTemplateQuerySchema),
    fileBody(TEMPLATE_IMPORT_MIMES, PDF_IMPORT_MAX_BYTES),
    reportController.importTemplate,
  );
  router.get('/templates/:id', ...guard, can('report_templates', 'view'), template, reportController.getTemplate);
  // Layout of the template as PDF (BIB-07).
  router.get(
    '/templates/:id/pdf',
    ...guard,
    can('report_templates', 'view'),
    template,
    reportController.templatePdf(providers),
  );
  router.patch(
    '/templates/:id',
    ...guard,
    can('report_templates', 'update'),
    template,
    validBody(updateTemplateSchema),
    reportController.updateTemplate,
  );
  router.delete(
    '/templates/:id',
    ...guard,
    can('report_templates', 'delete'),
    template,
    reportController.deleteTemplate,
  );
  router.post(
    '/templates/:id/sections',
    ...guard,
    can('report_templates', 'update'),
    template,
    validBody(templateSectionSchema),
    reportController.addTemplateSection,
  );
  router.put(
    '/templates/:id/sections/:sectionId',
    ...guard,
    can('report_templates', 'update'),
    templateSection,
    validBody(templateSectionSchema),
    reportController.updateTemplateSection,
  );
  router.delete(
    '/templates/:id/sections/:sectionId',
    ...guard,
    can('report_templates', 'update'),
    templateSection,
    reportController.removeTemplateSection,
  );
  router.put(
    '/templates/:id/layout',
    ...guard,
    can('report_templates', 'update'),
    template,
    validBody(reportLayoutSchema),
    reportController.setTemplateLayout,
  );
  router.post(
    '/templates/:id/sections/:sectionId/move',
    ...guard,
    can('report_templates', 'update'),
    templateSection,
    validBody(moveSectionSchema),
    reportController.moveTemplateSection,
  );

  // Technical responsible who signs the report (NLA-02): whoever drafts reports registers them.
  const signatory = validParams(signatoryIdParamSchema);
  router.get('/signatories', ...guard, can('expert_reports', 'view'), signatoryController.listSignatories);
  router.post(
    '/signatories',
    ...guard,
    can('expert_reports', 'create'),
    validBody(signatorySchema),
    signatoryController.createSignatory,
  );
  router.put(
    '/signatories/:id',
    ...guard,
    can('expert_reports', 'update'),
    signatory,
    validBody(signatorySchema),
    signatoryController.updateSignatory,
  );
  router.delete(
    '/signatories/:id',
    ...guard,
    can('expert_reports', 'delete'),
    signatory,
    signatoryController.deleteSignatory(deps.storage),
  );
  router.get(
    '/signatories/:id/logo',
    ...guard,
    can('expert_reports', 'view'),
    signatory,
    signatoryController.getSignatoryLogo(deps.storage),
  );
  router.post(
    '/signatories/:id/logo',
    ...guard,
    can('expert_reports', 'update'),
    signatory,
    fileBody('image/png', TENANT_LOGO_MAX_BYTES),
    signatoryController.setSignatoryLogo(deps.storage),
  );
  router.delete(
    '/signatories/:id/logo',
    ...guard,
    can('expert_reports', 'update'),
    signatory,
    signatoryController.removeSignatoryLogo(deps.storage),
  );

  router.get(
    '/',
    ...guard,
    can('expert_reports', 'view'),
    validParsedQuery(listReportsQuerySchema),
    reportController.listReports,
  );
  router.post(
    '/',
    ...guard,
    can('expert_reports', 'create'),
    validBody(createReportSchema),
    reportController.createReport(providers),
  );
  // Report made outside the Field Desk (ANL-02): the PDF goes straight to the bucket (AD-334), then is confirmed.
  router.post(
    '/file/upload',
    ...guard,
    can('expert_reports', 'create'),
    validBody(attachedReportUploadSchema),
    reportController.startAttachedReport(providers),
  );
  router.post(
    '/file/:uploadId/confirm',
    ...guard,
    can('expert_reports', 'create'),
    validParams(attachReportParamSchema),
    validBody(attachReportSchema),
    reportController.attachReport(providers),
  );
  router.get('/:id', ...guard, can('expert_reports', 'view'), report, reportController.getReport);
  router.delete('/:id', ...guard, can('expert_reports', 'delete'), report, reportController.deleteReport(providers));
  // Photos sent in the report (LMO-05), straight to the bucket (AD-334); the id comes from the browser so a resend
  // does not duplicate.
  router.post(
    '/:id/media/:mediaId/upload',
    ...guard,
    can('expert_reports', 'update'),
    validParams(reportMediaParamSchema),
    validBody(fileUploadSchema),
    reportController.startReportMedia(providers),
  );
  router.post(
    '/:id/media/:mediaId/confirm',
    ...guard,
    can('expert_reports', 'update'),
    validParams(reportMediaParamSchema),
    reportController.confirmReportMedia(providers),
  );
  router.get(
    '/:id/media/:mediaId',
    ...guard,
    can('expert_reports', 'view'),
    validParams(reportMediaParamSchema),
    reportController.getReportMedia(providers),
  );
  router.put(
    '/:id/sections',
    ...guard,
    can('expert_reports', 'update'),
    report,
    validBody(chooseReportSectionsSchema),
    reportController.chooseReportSections(providers),
  );
  router.post(
    '/:id/sections',
    ...guard,
    can('expert_reports', 'update'),
    report,
    validBody(addReportSectionSchema),
    reportController.addReportSection,
  );
  router.put(
    '/:id/layout',
    ...guard,
    can('expert_reports', 'update'),
    report,
    validBody(reportLayoutSchema),
    reportController.setReportLayout,
  );
  router.patch(
    '/:id/sections/:sectionId',
    ...guard,
    can('expert_reports', 'update'),
    reportSection,
    validBody(updateReportSectionSchema),
    reportController.updateReportSection,
  );
  router.delete(
    '/:id/sections/:sectionId',
    ...guard,
    can('expert_reports', 'update'),
    reportSection,
    reportController.removeReportSection,
  );
  router.post(
    '/:id/template',
    ...guard,
    can('report_templates', 'create'),
    report,
    validBody(updateTemplateSchema),
    reportController.saveReportAsTemplate(providers),
  );
  router.post(
    '/:id/sections/:sectionId/move',
    ...guard,
    can('expert_reports', 'update'),
    reportSection,
    validBody(moveSectionSchema),
    reportController.moveReportSection,
  );
  // Full process PDF in the body, like the minutes (AD-118, AD-152).
  router.post(
    '/:id/process',
    ...guard,
    can('expert_reports', 'update'),
    report,
    fileBody('application/pdf', PDF_IMPORT_MAX_BYTES),
    reportController.fillReportFromProcess,
  );
  router.post(
    '/:id/complete',
    ...guard,
    can('expert_reports', 'update'),
    report,
    validBody(completeReportSchema),
    reportController.completeReport(providers),
  );
  router.get(
    '/:id/pdf',
    ...guard,
    can('expert_reports', 'view'),
    report,
    validParsedQuery(reportPdfQuerySchema),
    reportController.reportPdf(providers),
  );
  router.get('/:id/docx', ...guard, can('expert_reports', 'view'), report, reportController.reportDocx(providers));
  return router;
};
