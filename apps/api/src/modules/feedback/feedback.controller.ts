import { respObj } from '@fielddesk/contracts';
import type { Request, Response } from 'express';
import type { Feedback, FeedbackRouterDeps } from './feedback.schema.js';
import * as feedbackService from './feedback.service.js';

export const send =
  (deps: FeedbackRouterDeps) =>
  async (req: Request, res: Response): Promise<void> => {
    await feedbackService.send(deps, req.tenantUser, req.body as Feedback);
    res.json(respObj({ data: { sent: true } }));
  };
