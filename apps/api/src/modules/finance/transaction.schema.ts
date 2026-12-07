import type {
  CreateInstallment,
  CreateTransaction,
  TransactionCategory,
  TransactionKind,
  TransactionStatus,
  UpdateTransaction,
} from '@fielddesk/contracts';
import {
  ALL_TRANSACTION_CATEGORIES,
  calendarDateSchema,
  createInstallmentSchema,
  createTransactionSchema,
  idSchema,
  SORT_ORDERS,
  TRANSACTION_KINDS,
  TRANSACTION_LIST_SORTS,
  TRANSACTION_STATUS,
  updateTransactionSchema,
} from '@fielddesk/contracts';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type { CreateInstallment, CreateTransaction, UpdateTransaction };
export { createInstallmentSchema, createTransactionSchema, updateTransactionSchema };

export const transactionIdParamSchema = z.object({ id: idSchema }).strict();
export const installmentIdParamSchema = z.object({ id: idSchema, installmentId: idSchema }).strict();

// `overdue` is a derived slice (expected or partial with a due date before today), not a stored status.
export const listTransactionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    kind: z.enum(TRANSACTION_KINDS).optional(),
    state: z.enum([...TRANSACTION_STATUS, 'overdue']).optional(),
    caseId: idSchema.optional(),
    // The route planning looks for travel expenses already launched (AD-301).
    category: z.enum(ALL_TRANSACTION_CATEGORIES).optional(),
    from: calendarDateSchema.optional(),
    to: calendarDateSchema.optional(),
    // Column click (AD-192); without it, the latest due date first.
    sort: z.enum(TRANSACTION_LIST_SORTS).default('dueDate'),
    order: z.enum(SORT_ORDERS).default('desc'),
  })
  .strict();
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

// Up to 25: two 12-month periods of complete months plus the one in progress (AD-255).
export const flowQuerySchema = z.object({ months: z.coerce.number().int().min(1).max(25).default(6) }).strict();
export type FlowQuery = z.infer<typeof flowQuerySchema>;
// Year of the revenue goal (AD-259); without it, the current one.
export const revenueGoalQuerySchema = z
  .object({ year: z.coerce.number().int().min(2000).max(2100).optional() })
  .strict();
export type RevenueGoalQuery = z.infer<typeof revenueGoalQuerySchema>;

// `months`: the Dashboard's period of complete months and, before it, the previous one of the same size.
export const categoriesQuerySchema = z
  .object({ kind: z.enum(TRANSACTION_KINDS), months: z.coerce.number().int().min(1).max(12).default(6) })
  .strict();
export type CategoriesQuery = z.infer<typeof categoriesQuerySchema>;

export type FinanceRouterDeps = { validToken: RequestHandler };

export type TransactionRecord = {
  id: string;
  kind: TransactionKind;
  category: TransactionCategory;
  categoryName?: string;
  description: string;
  amountCents: number;
  dueDate: string;
  status: TransactionStatus;
  settledDate?: string;
  // Income only (AD-111): received installments, received sum and what is left to receive.
  installments: InstallmentRecord[];
  receivedCents?: number;
  balanceCents?: number;
  caseId?: string;
  caseNumber?: string;
  // Whoever hired the case's technical assistant (AD-135).
  client?: string;
  // Only in the period report: the service object and order, and the perícia plaintiff.
  caseSubject?: string;
  serviceOrder?: string;
  plaintiff?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type InstallmentRecord = { id: string; amountCents: number; date: string; account?: string };

// X-ray view: what is receivable, what came in and went out in the month and what is overdue.
export type FinanceSummary = {
  receivableCents: number;
  lateCents: number;
  receivedMonthCents: number;
  expensesMonthCents: number;
};

// Dashboard (DSH-02): everything received in installments; per month it is the cash flow.
export type FeesDashboard = {
  receivableCents: number;
  receivedCents: number;
};

// Revenue goal of a year against what was received (MRA-02, MRA-03, AD-258, AD-259). `byMonth` is what came in
// each month of the year (12 rows); `years` the years with a goal plus the current one, newest first. Without a goal
// the pace fields are missing; `expectedCents` is the goal's monthly average times the months lived, the current
// one included (AD-260) (the whole goal for a past year, zero
// for a future one) and `perMonthCents` what is left split by the remaining months, the current one included.
export type RevenueGoal = {
  year: number;
  currentYear: number;
  years: number[];
  byMonth: { month: string; receivedCents: number }[];
  receivedCents: number;
  goalCents?: number;
  expectedCents?: number;
  perMonthCents?: number;
  monthsLeft: number;
};

export type MonthlyFlow = {
  month: string;
  receivedCents: number;
  receivableCents: number;
  expensesCents: number;
};

// Finance report for a period (DOC-03): the actual (received installments and expenses
// paid in the period) and the expected (fee balance and payable expenses due in it).
export type FinanceReportRow = {
  date: string;
  description: string;
  // What moved in the row; `feeCents` is the whole entry it belongs to.
  amountCents: number;
  feeCents: number;
  client?: string;
  serviceOrder?: string;
  account?: string;
};

export type FinanceReport = {
  received: FinanceReportRow[];
  paid: FinanceReportRow[];
  receivable: FinanceReportRow[];
  payable: FinanceReportRow[];
  totals: {
    receivedCents: number;
    paidCents: number;
    actualBalanceCents: number;
    receivableCents: number;
    payableCents: number;
    expectedBalanceCents: number;
  };
};

// Finance summary on the case sheet (DOC-02), only for admin/manager (AD-107).
export type CaseFinanceSummary = {
  feesCents: number;
  receivedCents: number;
  balanceCents: number;
  expensesCents: number;
};

export type CategoryTotal = { category: TransactionCategory; totalCents: number; previousCents: number };
