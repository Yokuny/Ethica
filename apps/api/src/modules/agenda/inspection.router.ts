import { Router } from 'express';
import { can } from '../../middlewares/authorization.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as inspectionController from './inspection.controller.js';
import {
  type InspectionRouterDeps,
  inspectionCaseParamSchema,
  inspectionMediaParamSchema,
  inspectionParamSchema,
  inspectionPeriodQuerySchema,
  mediaConfirmSchema,
  mediaUploadSchema,
  saveInspectionSchema,
  updateMediaSchema,
} from './inspection.schema.js';

// Field (CAM-01..07): inspection record and media, agenda permission (AD-137).
// Mounted on `/inspections`; `/day` and `/expert-case` come before `/:appointmentId`.
export const createInspectionRouter = (deps: InspectionRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck];
  const media = validParams(inspectionMediaParamSchema);

  router.get(
    '/period',
    ...guard,
    can('agenda', 'view'),
    validParsedQuery(inspectionPeriodQuerySchema),
    inspectionController.listPeriod,
  );
  router.get(
    '/expert-case/:caseId',
    ...guard,
    can('agenda', 'view'),
    validParams(inspectionCaseParamSchema),
    inspectionController.listByCase,
  );
  router.get(
    '/:appointmentId',
    ...guard,
    can('agenda', 'view'),
    validParams(inspectionParamSchema),
    inspectionController.getInspection,
  );
  router.put(
    '/:appointmentId',
    ...guard,
    can('agenda', 'update'),
    validParams(inspectionParamSchema),
    validBody(saveInspectionSchema),
    inspectionController.saveInspection,
  );
  // Sent straight to the bucket (AD-334): link, upload by the device, confirmation.
  router.post(
    '/:appointmentId/media/:mediaId/upload',
    ...guard,
    can('agenda', 'update'),
    media,
    validBody(mediaUploadSchema),
    inspectionController.startMedia(deps.storage),
  );
  router.post(
    '/:appointmentId/media/:mediaId/confirm',
    ...guard,
    can('agenda', 'update'),
    media,
    validBody(mediaConfirmSchema),
    inspectionController.confirmMedia(deps.storage),
  );
  router.get(
    '/:appointmentId/media/:mediaId',
    ...guard,
    can('agenda', 'view'),
    media,
    inspectionController.getMedia(deps.storage),
  );
  router.patch(
    '/:appointmentId/media/:mediaId',
    ...guard,
    can('agenda', 'update'),
    media,
    validBody(updateMediaSchema),
    inspectionController.updateCaption,
  );
  router.delete(
    '/:appointmentId/media/:mediaId',
    ...guard,
    can('agenda', 'delete'),
    media,
    inspectionController.removeMedia(deps.storage),
  );
  return router;
};
