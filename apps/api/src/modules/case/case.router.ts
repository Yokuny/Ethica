import { CSV_IMPORT_MAX_BYTES, PDF_IMPORT_MAX_BYTES, serviceOrderSettingsSchema } from '@fielddesk/contracts';
import { Router } from 'express';
import { can, isAdmin } from '../../middlewares/authorization.middleware.js';
import { fileBody } from '../../middlewares/file-body.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as caseController from './case.controller.js';
import type { CaseRouterDeps } from './case.schema.js';
import {
  attachmentConfirmParamSchema,
  attachmentConfirmSchema,
  attachmentIdParamSchema,
  caseIdParamSchema,
  createCaseSchema,
  createMovementSchema,
  fileUploadSchema,
  listCasesQuerySchema,
  movementIdParamSchema,
  updateCaseSchema,
} from './case.schema.js';
import { csvImportQuerySchema } from './import.schema.js';

export const createCaseRouter = (deps: CaseRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck];

  router.post('/', ...guard, can('expert_cases', 'create'), validBody(createCaseSchema), caseController.createCase);
  // Import (AD-114, AD-118): each PDF only returns the draft (several PDFs: one request each, AD-183); the CSV creates the cases.
  router.post(
    '/import/pdf',
    ...guard,
    can('expert_cases', 'create'),
    fileBody('application/pdf', PDF_IMPORT_MAX_BYTES),
    caseController.importPdf,
  );
  // Any spreadsheet (RSV-04): first the columns with the suggested field, then the import with the checked ones.
  router.post(
    '/import/csv/columns',
    ...guard,
    can('expert_cases', 'create'),
    fileBody('text/csv', CSV_IMPORT_MAX_BYTES),
    caseController.csvColumns,
  );
  router.post(
    '/import/csv',
    ...guard,
    can('expert_cases', 'create'),
    validParsedQuery(csvImportQuerySchema),
    fileBody('text/csv', CSV_IMPORT_MAX_BYTES),
    caseController.importCsv,
  );
  router.get('/stats', ...guard, can('expert_cases', 'view'), caseController.caseStats);
  router.get('/stalled', ...guard, can('expert_cases', 'view'), caseController.stalledSummary);
  router.get('/distribution', ...guard, can('expert_cases', 'view'), caseController.caseDistribution);
  router.get('/dashboard', ...guard, can('expert_cases', 'view'), caseController.caseDashboard);
  // Service order sequence of the office (NLA-01): set up by the admin on the office screen.
  router.get('/service-order', ...guard, can('expert_cases', 'view'), caseController.getServiceOrder);
  router.get('/service-order/preview', ...guard, can('expert_cases', 'view'), caseController.serviceOrderPreview);
  router.put(
    '/service-order',
    ...guard,
    isAdmin,
    validBody(serviceOrderSettingsSchema),
    caseController.setServiceOrder,
  );
  router.get(
    '/',
    ...guard,
    can('expert_cases', 'view'),
    validParsedQuery(listCasesQuerySchema),
    caseController.listCases,
  );
  router.get('/:id', ...guard, can('expert_cases', 'view'), validParams(caseIdParamSchema), caseController.getCase);
  // Files of the service (SPA-03), with the permission of the service (AD-137).
  // Sent straight to the bucket (AD-334): link, upload by the browser, confirmation.
  router.post(
    '/:id/attachments/upload',
    ...guard,
    can('expert_cases', 'update'),
    validParams(caseIdParamSchema),
    validBody(fileUploadSchema),
    caseController.startAttachment(deps.storage),
  );
  router.post(
    '/:id/attachments/:uploadId/confirm',
    ...guard,
    can('expert_cases', 'update'),
    validParams(attachmentConfirmParamSchema),
    validBody(attachmentConfirmSchema),
    caseController.confirmAttachment(deps.storage),
  );
  router.get(
    '/:id/attachments/:attachmentId',
    ...guard,
    can('expert_cases', 'view'),
    validParams(attachmentIdParamSchema),
    caseController.getAttachment(deps.storage),
  );
  router.delete(
    '/:id/attachments/:attachmentId',
    ...guard,
    can('expert_cases', 'update'),
    validParams(attachmentIdParamSchema),
    caseController.deleteAttachment(deps.storage),
  );
  // Movements that count for the stalled case (AD-121).
  router.post(
    '/:id/movements',
    ...guard,
    can('expert_cases', 'update'),
    validParams(caseIdParamSchema),
    validBody(createMovementSchema),
    caseController.addMovement,
  );
  router.delete(
    '/:id/movements/:movementId',
    ...guard,
    can('expert_cases', 'update'),
    validParams(movementIdParamSchema),
    caseController.removeMovement,
  );
  router.patch(
    '/:id',
    ...guard,
    can('expert_cases', 'update'),
    validParams(caseIdParamSchema),
    validBody(updateCaseSchema),
    caseController.updateCase,
  );
  router.delete(
    '/:id',
    ...guard,
    can('expert_cases', 'delete'),
    validParams(caseIdParamSchema),
    caseController.deleteCase(deps.storage),
  );

  return router;
};
