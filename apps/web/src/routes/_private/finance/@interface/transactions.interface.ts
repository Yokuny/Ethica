import {
  ALL_TRANSACTION_CATEGORIES,
  SORT_ORDERS,
  TRANSACTION_KINDS,
  TRANSACTION_LIST_SORTS,
} from '@fielddesk/contracts';
import { z } from 'zod';
import type { TransactionRecord } from '@/query/transaction.js';

export const transactionsSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).optional().default(20),
  kind: z.enum(TRANSACTION_KINDS).optional().catch(undefined),
  state: z.enum(['expected', 'partial', 'settled', 'canceled', 'overdue']).optional().catch(undefined),
  caseId: z.string().optional(),
  // The Dashboard categories open the list filtered by one (AD-346). An unknown value in the link opens the list
  // without that filter, never the error screen.
  category: z.enum(ALL_TRANSACTION_CATEGORIES).optional().catch(undefined),
  sort: z.enum(TRANSACTION_LIST_SORTS).optional(),
  order: z.enum(SORT_ORDERS).optional(),
});
export type TransactionsSearch = z.infer<typeof transactionsSearchSchema>;

export type TransactionPanel =
  | { kind: 'create' }
  | { kind: 'receive'; transaction: TransactionRecord }
  | { kind: 'pay'; transaction: TransactionRecord }
  | null;

// The entry page (SGD-02): `?id=`.
export const transactionDetailsSearchSchema = z.object({ id: z.string().min(1) });
export type TransactionDetailsSearch = z.infer<typeof transactionDetailsSearchSchema>;
