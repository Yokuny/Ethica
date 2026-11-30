import { useNavigate, useSearch } from '@tanstack/react-router';
import type { PaginationState, Updater } from '@tanstack/react-table';
import type { ProspectingSearch } from '../@interface/prospecting.interface.js';

export function useProspectingSearch() {
  const search = useSearch({ strict: false }) as ProspectingSearch;
  const navigate = useNavigate({ from: '/prospecting/' });

  function update(patch: Partial<ProspectingSearch>) {
    navigate({ search: (prev: ProspectingSearch) => ({ ...prev, ...patch }), replace: true });
  }

  function handlePaginationChange(updater: Updater<PaginationState>) {
    const current: PaginationState = { pageIndex: search.page - 1, pageSize: search.limit };
    const next = typeof updater === 'function' ? updater(current) : updater;
    update({ page: next.pageIndex + 1, limit: next.pageSize });
  }

  const hasFilters = Boolean(search.hideUnconfirmed || search.status);

  function clearFilters() {
    update({ hideUnconfirmed: undefined, status: undefined, page: 1 });
  }

  return { search, update, handlePaginationChange, hasFilters, clearFilters };
}
