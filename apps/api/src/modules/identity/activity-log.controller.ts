import { respObj } from '@fielddesk/contracts';
import type { Request, Response } from 'express';
import type { ListActivityLogQuery } from './activity-log.schema.js';
import * as activityLogService from './activity-log.service.js';

export const listActivities = async (req: Request, res: Response): Promise<void> => {
  const data = await activityLogService.listActivities(
    req.tenantUser.tenant as string,
    req.query as unknown as ListActivityLogQuery,
  );
  res.json(respObj({ data }));
};
