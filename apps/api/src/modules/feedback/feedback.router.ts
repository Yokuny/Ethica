import { Router } from 'express';
import { isMember } from '../../middlewares/authorization.middleware.js';
import { feedbackRateLimit } from '../../middlewares/rate-limit.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody } from '../../middlewares/validation.middleware.js';
import * as feedbackController from './feedback.controller.js';
import { type FeedbackRouterDeps, feedbackSchema } from './feedback.schema.js';

// Any role of the office (AD-354). The limit comes after the session: its key is the person.
export const createFeedbackRouter = (deps: FeedbackRouterDeps): Router => {
  const router = Router();
  router.post(
    '/',
    deps.validToken,
    tenantAssignmentCheck,
    isMember,
    feedbackRateLimit,
    validBody(feedbackSchema),
    feedbackController.send(deps),
  );
  return router;
};
