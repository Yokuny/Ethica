import type { TransactionCategory, TransactionStatus } from '@fielddesk/contracts';
import type { TransactionDocument } from '@fielddesk/db';
import { newObjectId, Transaction, tenantScoped, toObjectId } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type {
  CategoryTotal,
  CreateInstallment,
  CreateTransaction,
  FeesDashboard,
  FinanceSummary,
  ListTransactionsQuery,
  MonthlyFlow,
  TransactionRecord,
  UpdateTransaction,
} from './transaction.schema.js';

const toRecord = (doc: TransactionDocument): TransactionRecord => {
  const installments = (doc.installments ?? []).map((installment) => ({
    id: installment._id.toString(),
    amountCents: installment.amountCents,
    date: installment.date,
    account: installment.account,
  }));
  const receivedCents = installments.reduce((total, installment) => total + installment.amountCents, 0);
  return {
    id: doc._id.toString(),
    kind: doc.kind,
    category: doc.category,
    categoryName: doc.categoryName,
    description: doc.description,
    amountCents: doc.amountCents,
    dueDate: doc.dueDate,
    status: doc.status,
    settledDate: doc.settledDate,
    installments,
    ...(doc.kind === 'income' ? { receivedCents, balanceCents: doc.amountCents - receivedCents } : {}),
    caseId: doc.Case?.toString(),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

const toDocumentFields = ({ caseId, ...data }: UpdateTransaction) => {
  const fields: Record<string, unknown> = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
  if (caseId !== undefined) fields.Case = caseId;
  // Another category drops the name of the office's category (AD-159); reopening drops the payment date.
  const unset = {
    ...(data.category && data.category !== 'other_expenses' ? { categoryName: 1 } : {}),
    ...(data.status === 'expected' ? { settledDate: 1 } : {}),
  };
  return Object.keys(unset).length ? { ...fields, $unset: unset } : fields;
};

// Fee status (AD-111) calculated in the update itself, from the installments:
// none → expected; less than the amount → partial; the whole amount → settled.
const RECEIVED = { $sum: '$installments.amountCents' };
const STATUS_FROM_INSTALLMENTS = {
  $cond: [{ $eq: [RECEIVED, 0] }, 'expected', { $cond: [{ $lt: [RECEIVED, '$amountCents'] }, 'partial', 'settled'] }],
};
// An annulled fee stays annulled until it is reactivated (AD-200).
const INCOME_STATUS = { $cond: [{ $eq: ['$status', 'canceled'] }, 'canceled', STATUS_FROM_INSTALLMENTS] };

export const createTransaction = async (
  tenantId: string,
  data: CreateTransaction & Pick<UpdateTransaction, 'status'>,
): Promise<TransactionRecord> =>
  withDbTiming('finance.createTransaction', async () => {
    const doc = await Transaction.create({ Tenant: tenantId, ...toDocumentFields(data) });
    return toRecord(doc);
  });

// The fee of a case (AD-111), one per case even when two changes of the fee arrive together: the second gets
// `null` and updates the one already posted.
export const createCaseFee = async (
  tenantId: string,
  data: CreateTransaction & { caseId: string },
): Promise<TransactionRecord | null> =>
  withDbTiming('finance.createCaseFee', async () => {
    try {
      const doc = await Transaction.create({
        Tenant: tenantId,
        ...toDocumentFields(data),
        dedupeKey: `case_fee:${data.caseId}`,
      });
      return toRecord(doc);
    } catch (e) {
      if ((e as { code?: unknown }).code === 11000) return null;
      throw e;
    }
  });

export const findById = async (tenantId: string, id: string): Promise<TransactionRecord | null> =>
  withDbTiming('finance.findById', async () => {
    const doc = await Transaction.findOne(tenantScoped({ Tenant: tenantId, _id: id })).lean();
    return doc ? toRecord(doc) : null;
  });

// The case's automatic fixed fee (AD-111: changing the amount updates this one, it does not create another).
export const findFixedFee = async (tenantId: string, caseId: string): Promise<TransactionRecord | null> =>
  withDbTiming('finance.findFixedFee', async () => {
    const doc = await Transaction.findOne(
      tenantScoped({
        Tenant: tenantId,
        Case: caseId,
        kind: 'income' as const,
        // The case's automatic fee, fixed or contracted (AD-135): one per case.
        category: { $in: ['fixed_fees', 'contracted_fees'] as TransactionCategory[] },
      }),
    )
      .sort({ createdAt: -1 })
      .lean();
    return doc ? toRecord(doc) : null;
  });

export const updateTransaction = async (
  tenantId: string,
  id: string,
  data: UpdateTransaction,
): Promise<TransactionRecord | null> =>
  withDbTiming('finance.updateTransaction', async () => {
    const doc = await Transaction.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: id }),
      toDocumentFields(data),
      {
        returnDocument: 'after',
        runValidators: true,
      },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

// Fee edit: saves the fields and recalculates the status. With a new amount, it only updates if
// what was already received fits in it — `null` when it does not exist or when the amount would be below what was received.
export const updateIncome = async (
  tenantId: string,
  id: string,
  data: UpdateTransaction,
): Promise<TransactionRecord | null> =>
  withDbTiming('finance.updateIncome', async () => {
    // In a pipeline the removal is its own `$unset` stage: a `$`-prefixed key inside `$set` is rejected.
    const { $unset, ...set } = toDocumentFields(data) as Record<string, unknown> & { $unset?: object };
    const fields = Object.fromEntries(
      Object.entries(set).map(([key, value]) => [
        key,
        key === 'Case' ? toObjectId(value as string) : { $literal: value },
      ]),
    );
    const doc = await Transaction.findOneAndUpdate(
      {
        ...tenantScoped({ Tenant: tenantId, _id: id, kind: 'income' as const }),
        ...(data.amountCents !== undefined ? { $expr: { $lte: [RECEIVED, data.amountCents] } } : {}),
      },
      [{ $set: fields }, ...($unset ? [{ $unset: Object.keys($unset) }] : []), { $set: { status: INCOME_STATUS } }],
      { returnDocument: 'after', updatePipeline: true },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

// Annul a fee or reactivate it (AD-200): the installments stay saved and the status comes back from them.
export const setIncomeCanceled = async (
  tenantId: string,
  id: string,
  canceled: boolean,
): Promise<TransactionRecord | null> =>
  withDbTiming('finance.setIncomeCanceled', async () => {
    const doc = await Transaction.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: id, kind: 'income' as const }),
      [{ $set: { status: canceled ? 'canceled' : STATUS_FROM_INSTALLMENTS } }],
      { returnDocument: 'after', updatePipeline: true },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

// An installment only goes in if it fits in the balance — the condition is in the update itself, so two
// simultaneous installments do not exceed the amount. `null`: missing, expense or above the balance.
export const addInstallment = async (
  tenantId: string,
  id: string,
  installment: CreateInstallment,
): Promise<TransactionRecord | null> =>
  withDbTiming('finance.addInstallment', async () => {
    const fresh = {
      _id: newObjectId(),
      amountCents: installment.amountCents,
      date: installment.date,
      ...(installment.account ? { account: installment.account } : {}),
    };
    const doc = await Transaction.findOneAndUpdate(
      {
        ...tenantScoped({ Tenant: tenantId, _id: id, kind: 'income' as const }),
        $expr: { $lte: [{ $add: [RECEIVED, installment.amountCents] }, '$amountCents'] },
      },
      [
        { $set: { installments: { $concatArrays: [{ $ifNull: ['$installments', []] }, [{ $literal: fresh }]] } } },
        { $set: { status: INCOME_STATUS } },
      ],
      { returnDocument: 'after', updatePipeline: true },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

// Reversal: removes the installment and recalculates the status. `null` if the transaction or the installment does not exist.
export const removeInstallment = async (
  tenantId: string,
  id: string,
  installmentId: string,
): Promise<TransactionRecord | null> =>
  withDbTiming('finance.removeInstallment', async () => {
    const installmentOid = toObjectId(installmentId);
    const doc = await Transaction.findOneAndUpdate(
      { ...tenantScoped({ Tenant: tenantId, _id: id, kind: 'income' as const }), 'installments._id': installmentOid },
      [
        {
          $set: {
            installments: { $filter: { input: '$installments', cond: { $ne: ['$$this._id', installmentOid] } } },
          },
        },
        { $set: { status: INCOME_STATUS } },
      ],
      { returnDocument: 'after', updatePipeline: true },
    ).lean();
    return doc ? toRecord(doc) : null;
  });

export const deleteTransaction = async (tenantId: string, id: string): Promise<{ deletedCount: number }> =>
  withDbTiming('finance.deleteTransaction', async () => {
    const result = await Transaction.deleteOne(tenantScoped({ Tenant: tenantId, _id: id }));
    return { deletedCount: result.deletedCount ?? 0 };
  });

const OPEN: TransactionStatus[] = ['expected', 'partial'];

const stateFilter = (state: ListTransactionsQuery['state'], today: string) => {
  if (!state) return {};
  if (state === 'overdue') return { status: { $in: OPEN }, dueDate: { $lt: today } };
  return { status: state };
};

export const listTransactions = async (
  tenantId: string,
  query: ListTransactionsQuery,
  today: string,
): Promise<{ items: TransactionRecord[]; total: number }> =>
  withDbTiming('finance.listTransactions', async () => {
    const dueDate = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lt: query.to } : {}),
    };
    const filter = tenantScoped({
      Tenant: tenantId,
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.caseId ? { Case: query.caseId } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(Object.keys(dueDate).length ? { dueDate } : {}),
      ...stateFilter(query.state, today),
    });
    const [docs, total] = await Promise.all([
      // Column click (AD-192): the description ignores upper case and accents.
      Transaction.find(filter)
        .collation({ locale: 'pt', strength: 1 })
        .sort({ [query.sort]: query.order === 'asc' ? 1 : -1, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      Transaction.countDocuments(filter),
    ]);
    return { items: docs.map(toRecord), total };
  });

const sum = async (pipeline: object[]): Promise<number> => {
  const [row] = await Transaction.aggregate<{ total: number }>([
    ...(pipeline as never[]),
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return row?.total ?? 0;
};

// Receivable balance of the open income (amount − installments).
const BALANCE = { $subtract: ['$amountCents', RECEIVED] };

// `monthStart`/`nextMonthStart` are `YYYY-MM-DD` in the display time zone, calculated by the service.
export const summary = async (
  tenantId: string,
  range: { today: string; monthStart: string; nextMonthStart: string },
): Promise<FinanceSummary> =>
  withDbTiming('finance.summary', async () => {
    const Tenant = toObjectId(tenantId);
    const month = { $gte: range.monthStart, $lt: range.nextMonthStart };
    const open = { Tenant, kind: 'income', status: { $in: OPEN } };
    const [receivableCents, lateCents, receivedMonthCents, expensesMonthCents] = await Promise.all([
      sum([{ $match: open }, { $project: { amount: BALANCE } }]),
      sum([{ $match: { ...open, dueDate: { $lt: range.today } } }, { $project: { amount: BALANCE } }]),
      // Received in the month = installments by the date they hit the account (PRZ-02.5).
      sum([
        { $match: { Tenant, kind: 'income', status: { $ne: 'canceled' } } },
        { $unwind: '$installments' },
        { $match: { 'installments.date': month } },
        { $project: { amount: '$installments.amountCents' } },
      ]),
      sum([
        { $match: { Tenant, kind: 'expense', status: { $ne: 'canceled' }, dueDate: month } },
        { $project: { amount: '$amountCents' } },
      ]),
    ]);
    return { receivableCents, lateCents, receivedMonthCents, expensesMonthCents };
  });

// Received in each month (`YYYY-MM`) of a year, by the date each installment hit the account (MRA-02): the
// effective payment date, never the due or hiring date. Same sums as the cash flow's received.
export const receivedByMonth = async (tenantId: string, year: number): Promise<Map<string, number>> =>
  withDbTiming('finance.receivedByMonth', async () => {
    const rows = await Transaction.aggregate<{ _id: string; total: number }>([
      { $match: { Tenant: toObjectId(tenantId), kind: 'income', status: { $ne: 'canceled' } } },
      { $unwind: '$installments' },
      { $match: { 'installments.date': { $gte: `${year}-01-01`, $lt: `${year + 1}-01-01` } } },
      { $group: { _id: { $substrBytes: ['$installments.date', 0, 7] }, total: { $sum: '$installments.amountCents' } } },
    ]);
    return new Map(rows.map((row) => [row._id, row.total]));
  });

export const feesDashboard = async (tenantId: string): Promise<FeesDashboard> =>
  withDbTiming('finance.feesDashboard', async () => {
    const Tenant = toObjectId(tenantId);
    const [receivableCents, receivedCents] = await Promise.all([
      sum([{ $match: { Tenant, kind: 'income', status: { $in: OPEN } } }, { $project: { amount: BALANCE } }]),
      sum([
        { $match: { Tenant, kind: 'income', status: { $ne: 'canceled' } } },
        { $unwind: '$installments' },
        { $project: { amount: '$installments.amountCents' } },
      ]),
    ]);
    return { receivableCents, receivedCents };
  });

// One row per month (`YYYY-MM`): received by each installment's date; receivable by the balance of the
// open income in the due month; paid expense by the settlement month and expected by the
// due month. Months without movement come in as zero.
export const monthlyFlow = async (tenantId: string, months: string[]): Promise<MonthlyFlow[]> =>
  withDbTiming('finance.monthlyFlow', async () => {
    const Tenant = toObjectId(tenantId);
    const first = `${months[0]}-01`;
    const byMonth = (series: string, data: unknown, amount: unknown) => [
      { $project: { series: { $literal: series }, data, amount } },
      { $match: { data: { $gte: first } } },
    ];
    const rows = await Transaction.aggregate<{ _id: { month: string; series: string }; total: number }>([
      { $match: { Tenant, status: { $ne: 'canceled' } } },
      {
        $facet: {
          received: [
            { $match: { kind: 'income' } },
            { $unwind: '$installments' },
            ...byMonth('received', '$installments.date', '$installments.amountCents'),
          ],
          receivable: [
            { $match: { kind: 'income', status: { $in: OPEN } } },
            ...byMonth('receivable', '$dueDate', BALANCE),
          ],
          expenses: [
            { $match: { kind: 'expense' } },
            ...byMonth(
              'expenses',
              { $cond: [{ $eq: ['$status', 'settled'] }, '$settledDate', '$dueDate'] },
              '$amountCents',
            ),
          ],
        },
      },
      { $project: { rows: { $concatArrays: ['$received', '$receivable', '$expenses'] } } },
      { $unwind: '$rows' },
      { $replaceRoot: { newRoot: '$rows' } },
      { $group: { _id: { month: { $substrBytes: ['$data', 0, 7] }, series: '$series' }, total: { $sum: '$amount' } } },
    ]);
    const totals = new Map(rows.map((row) => [`${row._id.month}:${row._id.series}`, row.total]));
    return months.map((month) => ({
      month,
      receivedCents: totals.get(`${month}:received`) ?? 0,
      receivableCents: totals.get(`${month}:receivable`) ?? 0,
      expensesCents: totals.get(`${month}:expenses`) ?? 0,
    }));
  });

// Per category, what moved in the period by the dates of `monthlyFlow`: income by each installment received,
// expense by the settlement date (or the due date while open). Same sums as the cash flow's received and expenses.
export const totalsByCategory = async (
  tenantId: string,
  kind: string,
  period: { previousStart: string; currentStart: string; end: string },
): Promise<CategoryTotal[]> =>
  withDbTiming('finance.totalsByCategory', async () => {
    const income = kind === 'income';
    const rows = await Transaction.aggregate<{ _id: CategoryTotal['category']; total: number; previous: number }>([
      { $match: { Tenant: toObjectId(tenantId), kind, status: { $ne: 'canceled' } } },
      ...(income ? [{ $unwind: '$installments' }] : []),
      {
        $project: {
          category: 1,
          data: income
            ? '$installments.date'
            : { $cond: [{ $eq: ['$status', 'settled'] }, '$settledDate', '$dueDate'] },
          amount: income ? '$installments.amountCents' : '$amountCents',
        },
      },
      { $match: { data: { $gte: period.previousStart, $lt: period.end } } },
      {
        $group: {
          _id: '$category',
          total: { $sum: { $cond: [{ $gte: ['$data', period.currentStart] }, '$amount', 0] } },
          previous: { $sum: { $cond: [{ $lt: ['$data', period.currentStart] }, '$amount', 0] } },
        },
      },
      { $sort: { total: -1, previous: -1 } },
    ]);
    return rows.map((row) => ({ category: row._id, totalCents: row.total, previousCents: row.previous }));
  });

// Data export (DOC-04), case sheet (with `caseId`) and period report
// (with `period`: what had an installment, settlement or due date between `from` and `to`).
export const listAll = async (
  tenantId: string,
  filter: { caseId?: string; period?: { from: string; to: string } } = {},
): Promise<TransactionRecord[]> =>
  withDbTiming('finance.listAll', async () => {
    const entre = filter.period ? { $gte: filter.period.from, $lte: filter.period.to } : undefined;
    const docs = await Transaction.find(
      tenantScoped({
        Tenant: tenantId,
        ...(filter.caseId ? { Case: filter.caseId } : {}),
        ...(entre ? { $or: [{ 'installments.date': entre }, { settledDate: entre }, { dueDate: entre }] } : {}),
      }),
    )
      .sort({ dueDate: 1 })
      .lean();
    return docs.map(toRecord);
  });

// Expense categories created by the office (AD-159): the names already used, by name.
export const listExpenseNames = async (tenantId: string): Promise<string[]> =>
  withDbTiming('finance.listExpenseNames', async () => {
    const rows = await Transaction.aggregate<{ _id: string }>([
      { $match: { Tenant: toObjectId(tenantId), kind: 'expense', categoryName: { $type: 'string' } } },
      { $group: { _id: '$categoryName' } },
    ]);
    return rows.map((row) => row._id).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  });
