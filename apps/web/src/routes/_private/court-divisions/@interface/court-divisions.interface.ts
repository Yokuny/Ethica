import { BRAZILIAN_STATES, COURTTYPES } from '@ethica/contracts';
import { z } from 'zod';

export const courtDivisionsSearchSchema = z.object({
  state: z.array(z.enum(BRAZILIAN_STATES)).optional(),
  city: z.array(z.string()).optional(),
  courtType: z.array(z.enum(COURTTYPES)).optional(),
  q: z.string().optional().default(''),
});
export type CourtDivisionsSearch = z.infer<typeof courtDivisionsSearchSchema>;

export const courtDivisionDetailsSearchSchema = z.object({ id: z.string().catch('') });
export type CourtDivisionDetailsSearch = z.infer<typeof courtDivisionDetailsSearchSchema>;
