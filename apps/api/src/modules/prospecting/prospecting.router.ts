import { Router } from 'express';
import { can } from '../../middlewares/authorization.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as prospectingController from './prospecting.controller.js';
import {
  closeLeadSchema,
  leadParamSchema,
  linkOrganSchema,
  listAssistanceQuerySchema,
  listExpertQuerySchema,
  municipalitiesQuerySchema,
  type ProspectingRouterDeps,
  prospectAreaIdParamSchema,
  prospectAreaSchema,
  updateLeadSchema,
} from './prospecting.schema.js';

// Prospecção: the signed-in person's areas, the city of the organs the reading could not place and the lists. Every
// route needs the complete package (AD-329).
export const createProspectingRouter = (deps: ProspectingRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck, prospectingController.requireProspecting];
  const byId = validParams(prospectAreaIdParamSchema);
  const byProcess = validParams(leadParamSchema);

  router.get('/areas', ...guard, can('prospecting', 'view'), prospectingController.listAreas);
  router.get(
    '/assistance',
    ...guard,
    can('prospecting', 'view'),
    validParsedQuery(listAssistanceQuerySchema),
    prospectingController.listAssistance,
  );
  router.get(
    '/expert',
    ...guard,
    can('prospecting', 'view'),
    validParsedQuery(listExpertQuerySchema),
    prospectingController.listExpert,
  );
  router.get(
    '/municipalities',
    ...guard,
    can('prospecting', 'view'),
    validParsedQuery(municipalitiesQuerySchema),
    prospectingController.listMunicipalities,
  );
  router.get(
    '/district-cities',
    ...guard,
    can('prospecting', 'view'),
    validParsedQuery(municipalitiesQuerySchema),
    prospectingController.listDistrictCities,
  );
  router.post(
    '/areas',
    ...guard,
    can('prospecting', 'update'),
    validBody(prospectAreaSchema),
    prospectingController.createArea,
  );
  router.put(
    '/areas/:id',
    ...guard,
    can('prospecting', 'update'),
    byId,
    validBody(prospectAreaSchema),
    prospectingController.updateArea,
  );
  router.delete('/areas/:id', ...guard, can('prospecting', 'update'), byId, prospectingController.deleteArea);
  router.post(
    '/organs',
    ...guard,
    can('prospecting', 'update'),
    validBody(linkOrganSchema),
    prospectingController.linkOrgan,
  );
  router.get(
    '/leads/:processNumber',
    ...guard,
    can('prospecting', 'view'),
    byProcess,
    prospectingController.getProcess,
  );
  router.put(
    '/leads/:processNumber',
    ...guard,
    can('prospecting', 'update'),
    byProcess,
    validBody(updateLeadSchema),
    prospectingController.updateLead,
  );
  router.post(
    '/leads/:processNumber/discard',
    ...guard,
    can('prospecting', 'delete'),
    byProcess,
    prospectingController.discardLead,
  );
  router.post(
    '/leads/:processNumber/close',
    ...guard,
    can('prospecting', 'create'),
    byProcess,
    validBody(closeLeadSchema),
    prospectingController.closeLead,
  );
  router.get(
    '/leads/:processNumber/prefill',
    ...guard,
    can('prospecting', 'create'),
    byProcess,
    prospectingController.prefillLead,
  );
  return router;
};
