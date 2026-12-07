import { CSV_IMPORT_MAX_BYTES } from '@fielddesk/contracts';
import { Router } from 'express';
import { can } from '../../middlewares/authorization.middleware.js';
import { fileBody } from '../../middlewares/file-body.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import type { CaseRouterDeps } from './case.schema.js';
import * as courtDivisionController from './court-division.controller.js';
import {
  courtDivisionCitiesQuerySchema,
  courtDivisionIdParamSchema,
  courtDivisionNoteSchema,
  courtDivisionSuggestionParamSchema,
  courtDivisionVoteSchema,
  createCourtDivisionSchema,
  listCourtDivisionsQuerySchema,
  updateCourtDivisionSchema,
} from './court-division.schema.js';

// Contact book of court divisions (VAR-01..02, AD-151), shared by all offices; a change is a suggestion (AD-321). `/cities` and `/import` come before `/:id`.
export const createCourtDivisionRouter = (deps: CaseRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck];
  const byId = validParams(courtDivisionIdParamSchema);

  router.get(
    '/',
    ...guard,
    can('court_divisions', 'view'),
    validParsedQuery(listCourtDivisionsQuerySchema),
    courtDivisionController.listCourtDivisions,
  );
  router.get(
    '/cities',
    ...guard,
    can('court_divisions', 'view'),
    validParsedQuery(courtDivisionCitiesQuerySchema),
    courtDivisionController.listCities,
  );
  router.post(
    '/',
    ...guard,
    can('court_divisions', 'create'),
    validBody(createCourtDivisionSchema),
    courtDivisionController.createCourtDivision,
  );
  router.post(
    '/import',
    ...guard,
    can('court_divisions', 'create'),
    fileBody('text/csv', CSV_IMPORT_MAX_BYTES),
    courtDivisionController.importCsv,
  );
  router.get('/:id', ...guard, can('court_divisions', 'view'), byId, courtDivisionController.getCourtDivision);
  router.patch(
    '/:id',
    ...guard,
    can('court_divisions', 'update'),
    byId,
    validBody(updateCourtDivisionSchema),
    courtDivisionController.suggestCourtDivision,
  );
  router.get(
    '/:id/suggestions',
    ...guard,
    can('court_divisions', 'view'),
    byId,
    courtDivisionController.listSuggestions,
  );
  router.put(
    '/:id/suggestions/:suggestionId/vote',
    ...guard,
    can('court_divisions', 'update'),
    validParams(courtDivisionSuggestionParamSchema),
    validBody(courtDivisionVoteSchema),
    courtDivisionController.voteSuggestion,
  );
  router.put(
    '/:id/note',
    ...guard,
    can('court_divisions', 'update'),
    byId,
    validBody(courtDivisionNoteSchema),
    courtDivisionController.saveNote,
  );
  return router;
};
