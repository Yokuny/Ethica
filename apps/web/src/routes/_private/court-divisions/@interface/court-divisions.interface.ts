import { BRAZILIAN_STATES, COURTTYPES } from '@fielddesk/contracts';
import { z } from 'zod';

export const courtDivisionsSearchSchema = z.object({
  state: z.array(z.enum(BRAZILIAN_STATES)).optional().catch(undefined),
  city: z.array(z.string()).optional().catch(undefined),
  courtType: z.array(z.enum(COURTTYPES)).optional().catch(undefined),
  q: z.string().optional().default(''),
});
export type CourtDivisionsSearch = z.infer<typeof courtDivisionsSearchSchema>;

export const courtDivisionDetailsSearchSchema = z.object({ id: z.string().catch('') });
export type CourtDivisionDetailsSearch = z.infer<typeof courtDivisionDetailsSearchSchema>;
