import { COURTTYPES, calendarDateSchema, processNumberSchema, SERVICE_TYPES, SIDES } from '@fielddesk/contracts';
import { z } from 'zod';

// Prospecção: "Fechar" (assistance) passes the lead's process and the client side; "Cadastrar serviço" (expert)
// passes the process, the court, its type, the service type and the nomination day as the form's first values.
export const caseAddSearchSchema = z.object({
  lead: processNumberSchema.optional().catch(undefined),
  client: z.enum(SIDES).optional().catch(undefined),
  processNumber: processNumberSchema.optional().catch(undefined),
  court: z.string().trim().min(1).max(20).optional().catch(undefined),
  courtType: z.enum(COURTTYPES).optional().catch(undefined),
  serviceType: z.enum(SERVICE_TYPES).optional().catch(undefined),
  nominationDate: calendarDateSchema.optional().catch(undefined),
});
export type CaseAddSearch = z.infer<typeof caseAddSearchSchema>;
