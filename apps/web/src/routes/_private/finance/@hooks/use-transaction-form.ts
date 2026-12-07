import { type CreateTransaction, createTransactionSchema, TRANSACTION_CATEGORIES } from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { casesQuery } from '@/query/case.js';
import { createTransactionMutation, type TransactionRecord, updateTransactionMutation } from '@/query/transaction.js';

const CASES_LIMIT = 100;

// Same form to post and edit: with `transaction` it edits, without it it creates. The edit form stays on the
// entry page beside receipts and reversals (AD-312), so it follows the saved entry and keeps what is being typed.
export function useTransactionForm({ transaction, onDone }: { transaction?: TransactionRecord; onDone: () => void }) {
  const queryClient = useQueryClient();
  const cases = useQuery(casesQuery({ limit: CASES_LIMIT }));
  const form = useForm<CreateTransaction>({
    resolver: zodResolver(createTransactionSchema),
    resetOptions: { keepDirtyValues: true },
    values: transaction && {
      kind: transaction.kind,
      category: transaction.category,
      categoryName: transaction.categoryName,
      description: transaction.description,
      amountCents: transaction.amountCents,
      dueDate: transaction.dueDate,
      settledDate: transaction.settledDate,
      caseId: transaction.caseId,
    },
    defaultValues: transaction
      ? undefined
      : {
          kind: 'income',
          category: 'advance_fees',
          description: '',
          amountCents: 0,
          dueDate: formatDisplayDate(new Date()),
        },
  });
  const createMutation = useMutation(createTransactionMutation(queryClient));
  const updateMutation = useMutation(updateTransactionMutation(queryClient));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isPending = createMutation.isPending || updateMutation.isPending;
  const kind = form.watch('kind');

  function onSubmit(data: CreateTransaction) {
    if (isPending) return;
    setErrorMessage(null);
    const options = { onSuccess: onDone, onError: (error: Error) => setErrorMessage(error.message) };
    if (transaction) updateMutation.mutate({ id: transaction.id, data }, options);
    else createMutation.mutate(data, options);
  }

  // Changing the kind moves the category to the first one of that kind.
  function handleKindChange(value: string) {
    form.setValue('category', TRANSACTION_CATEGORIES[value as CreateTransaction['kind']][0]);
    form.setValue('categoryName', undefined);
  }

  const caseItems = (cases.data?.items ?? []).map((legalCase) => ({
    value: legalCase.id,
    label: [legalCase.processNumber, legalCase.subject].filter(Boolean).join(' · '),
  }));

  return {
    form,
    kind,
    onSubmit: form.handleSubmit(onSubmit),
    handleKindChange,
    isPending,
    errorMessage,
    caseItems,
  };
}
