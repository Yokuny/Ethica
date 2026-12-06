import { Transaction } from './models/transaction.model.js';
import { tenantScoped } from './tenantScoped.js';

// Read-only functions over `Transaction` for whoever cannot depend on the `finance` module (the `case`
// module, AD-345). No business rule and no write here.

// What was already received of the case's automatic fee, fixed or contracted (AD-135): the same entry and the
// same sum the finance module uses when the fee changes (`findFixedFee`, `updateIncome`). 0 without a fee.
export const receivedOnCaseFee = async (tenantId: string, caseId: string): Promise<number> => {
  const fee = await Transaction.findOne(
    tenantScoped({
      Tenant: tenantId,
      Case: caseId,
      kind: 'income' as const,
      category: { $in: ['fixed_fees' as const, 'contracted_fees' as const] },
    }),
    { installments: 1 },
  )
    .sort({ createdAt: -1 })
    .lean();
  return (fee?.installments ?? []).reduce((total, installment) => total + installment.amountCents, 0);
};
