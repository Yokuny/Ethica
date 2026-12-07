import { ACTIVITY_LOG_ACTIONS, ACTIVITY_LOG_MODULES } from '@fielddesk/contracts';
import { z } from 'zod';

export const activityLogSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).optional().default(20),
  from: z.string().optional(),
  to: z.string().optional(),
  userId: z.array(z.string()).optional().catch(undefined),
  module: z.array(z.enum(ACTIVITY_LOG_MODULES)).optional().catch(undefined),
  action: z.array(z.enum(ACTIVITY_LOG_ACTIONS)).optional().catch(undefined),
});
export type ActivityLogSearch = z.infer<typeof activityLogSearchSchema>;
