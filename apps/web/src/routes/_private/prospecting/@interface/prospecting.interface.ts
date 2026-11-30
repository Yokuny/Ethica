import { LEAD_STATUSES } from '@ethica/contracts';
import { z } from 'zod';

// Filters of the "Para assistente técnico" list, in the URL (AD-257: simple values come back as text).
export const assistanceSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  scope: z.enum(['mine', 'office']).optional().default('mine'),
  hideUnconfirmed: z.enum(['true']).optional().catch(undefined),
  status: z.enum(LEAD_STATUSES).optional().catch(undefined),
});
export type AssistanceSearch = z.infer<typeof assistanceSearchSchema>;
