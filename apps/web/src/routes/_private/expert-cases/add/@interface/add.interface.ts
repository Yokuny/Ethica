import { processNumberSchema, SERVICE_TYPES, SIDES } from '@ethica/contracts';
import { z } from 'zod';

// Prospecção: "Fechar" (assistance) passes the lead's process and the client side; "Cadastrar serviço" (expert)
// passes the process, the court and the service type as the form's first values.
export const caseAddSearchSchema = z.object({
  lead: processNumberSchema.optional().catch(undefined),
  client: z.enum(SIDES).optional().catch(undefined),
  processNumber: processNumberSchema.optional().catch(undefined),
  court: z.string().trim().min(1).max(20).optional().catch(undefined),
  serviceType: z.enum(SERVICE_TYPES).optional().catch(undefined),
});
export type CaseAddSearch = z.infer<typeof caseAddSearchSchema>;
