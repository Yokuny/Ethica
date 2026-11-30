import { processNumberSchema, SIDES } from '@ethica/contracts';
import { z } from 'zod';

// "Fechar" of the Prospecção: the process of the lead fills the form, and this side is the client.
export const caseAddSearchSchema = z.object({
  lead: processNumberSchema.optional().catch(undefined),
  client: z.enum(SIDES).optional().catch(undefined),
});
export type CaseAddSearch = z.infer<typeof caseAddSearchSchema>;
