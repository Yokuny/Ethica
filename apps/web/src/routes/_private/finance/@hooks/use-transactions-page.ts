import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import type { PaginationState, SortingState, Updater } from '@tanstack/react-table';
import { useState } from 'react';
import { toast } from '@/lib/helpers/toast.helper.js';
import { type TransactionRecord, updateTransactionMutation } from '@/query/transaction.js';
import type { TransactionPanel, TransactionsSearch } from '../@interface/transactions.interface.js';

export function useTransactionsPage() {
  const search = useSearch({ strict: false }) as TransactionsSearch;
  const navigate = useNavigate({ from: '/finance/' });
  const queryClient = useQueryClient();
  const updateMutation = useMutation(updateTransactionMutation(queryClient));
  const [panel, setPanel] = useState<TransactionPanel>(null);

  function update(patch: Partial<TransactionsSearch>) {
    navigate({ search: (prev: TransactionsSearch) => ({ ...prev, ...patch }), replace: true });
  }

  // Column click (AD-192): ascending, descending, then back to the latest due date first.
  const sorting: SortingState = search.sort ? [{ id: search.sort, desc: search.order === 'desc' }] : [];
  function handleSortingChange(updater: Updater<SortingState>) {
    const [next] = typeof updater === 'function' ? updater(sorting) : updater;
    update({ sort: next?.id as TransactionsSearch['sort'], order: next && (next.desc ? 'desc' : 'asc'), page: 1 });
  }

  function handlePaginationChange(updater: Updater<PaginationState>) {
    const current: PaginationState = { pageIndex: search.page - 1, pageSize: search.limit };
    const next = typeof updater === 'function' ? updater(current) : updater;
    update({ page: next.pageIndex + 1, limit: next.pageSize });
  }

  // Quick row actions: annul, reactivate and reopen.
  function setStatus(transaction: TransactionRecord, status: 'canceled' | 'expected') {
    updateMutation.mutate(
      { id: transaction.id, data: { status } },
      { onError: (error: Error) => toast.error(error.message) },
    );
  }

  const activeFilters = [search.kind, search.state, search.caseId, search.category].filter(Boolean).length;

  return {
    search,
    update,
    panel,
    setPanel,
    handlePaginationChange,
    sorting,
    handleSortingChange,
    setStatus,
    activeFilters,
    clearFilters: () => update({ kind: undefined, state: undefined, caseId: undefined, category: undefined, page: 1 }),
  };
}
