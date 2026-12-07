import {
  CASE_LIST_SORTS,
  CASE_PHASES,
  CASE_SITUATIONS,
  CASE_STATUS,
  COURTTYPES,
  type CreateCase,
  SERVICE_TYPES,
  SORT_ORDERS,
  type UpdateCase,
} from '@fielddesk/contracts';
import { z } from 'zod';

export const casesSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).optional().default(20),
  q: z.string().optional().default(''),
  // Option filters with several values (FIL-03).
  phase: z.array(z.enum(CASE_PHASES)).optional().catch(undefined),
  status: z.array(z.enum(CASE_STATUS)).optional().catch(undefined),
  courtType: z.array(z.enum(COURTTYPES)).optional().catch(undefined),
  // Open or closed (AD-308).
  situation: z.array(z.enum(CASE_SITUATIONS)).optional().catch(undefined),
  // "Tipo de serviço" filter (AD-310).
  serviceType: z.array(z.enum(SERVICE_TYPES)).optional().catch(undefined),
  serviceOrder: z.string().optional(),
  sort: z.enum(CASE_LIST_SORTS).optional(),
  order: z.enum(SORT_ORDERS).optional(),
  deliveryFrom: z.string().optional(),
  deliveryTo: z.string().optional(),
});
export type CasesSearch = z.infer<typeof casesSearchSchema>;

// `add` and `details` form fields: the edit ones + the report deadline, the perícia date and the payment,
// which only exist at registration (the delivery deadline, AD-109, the appointment, AD-160, and the
// receipt, AD-176).
export type CaseFormValues = UpdateCase & Pick<CreateCase, 'reportDueDate' | 'inspection' | 'payment'>;
