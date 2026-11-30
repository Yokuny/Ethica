import { Router } from 'express';
import { can } from '../../middlewares/authorization.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as prospectingController from './prospecting.controller.js';
import {
  linkOrganSchema,
  listAssistanceQuerySchema,
  municipalitiesQuerySchema,
  type ProspectingRouterDeps,
  prospectAreaIdParamSchema,
  prospectAreaSchema,
} from './prospecting.schema.js';

// Prospecção: the signed-in person's areas, the city of the organs the reading could not place and the lists.
export const createProspectingRouter = (deps: ProspectingRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck];
  const byId = validParams(prospectAreaIdParamSchema);

  router.get('/areas', ...guard, can('prospecting', 'view'), prospectingController.listAreas);
  router.get(
    '/assistance',
    ...guard,
    can('prospecting', 'view'),
    validParsedQuery(listAssistanceQuerySchema),
    prospectingController.listAssistance,
  );
  router.get(
    '/municipalities',
    ...guard,
    can('prospecting', 'view'),
    validParsedQuery(municipalitiesQuerySchema),
    prospectingController.listMunicipalities,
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
  return router;
};
