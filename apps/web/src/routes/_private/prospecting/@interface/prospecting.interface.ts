import { LEAD_STATUSES } from '@fielddesk/contracts';
import { z } from 'zod';

export const PROSPECTING_TABS = ['assistance', 'expert'] as const;
export type ProspectingTab = (typeof PROSPECTING_TABS)[number];

// The hub's tab and the filters of its lists, in the URL (AD-257: simple values come back as text). Without `tab`,
// the person's practice picks it; `scope` serves both lists, the others only "Para assistente técnico".
export const prospectingSearchSchema = z.object({
  tab: z.enum(PROSPECTING_TABS).optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  scope: z.enum(['mine', 'office']).optional().default('mine'),
  hideUnconfirmed: z.enum(['true']).optional().catch(undefined),
  status: z.enum(LEAD_STATUSES).optional().catch(undefined),
});
export type ProspectingSearch = z.infer<typeof prospectingSearchSchema>;

// The details page of a process, addressed by its CNJ number (the key of the lead endpoints).
export const prospectingDetailsSearchSchema = z.object({ processNumber: z.string().catch('') });
export type ProspectingDetailsSearch = z.infer<typeof prospectingDetailsSearchSchema>;
