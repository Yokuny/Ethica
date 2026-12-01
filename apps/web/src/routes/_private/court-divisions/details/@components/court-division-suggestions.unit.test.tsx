// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type CourtDivisionSuggestionRecord, courtDivisionSuggestionsQuery } from '@/query/court-division.js';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

import { CourtDivisionSuggestions } from './court-division-suggestions.js';

const suggestions: CourtDivisionSuggestionRecord[] = [
  { id: 's1', field: 'phones', value: '(19) 3000-0000', score: 1, votes: 3, myVote: true },
  { id: 's2', field: 'phones', value: '(19) 3111-1111', score: -1, votes: 1 },
];

const renderSuggestions = (canVote = true) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(courtDivisionSuggestionsQuery('d1').queryKey, suggestions);
  render(
    <QueryClientProvider client={queryClient}>
      <CourtDivisionSuggestions divisionId="d1" canVote={canVote} />
    </QueryClientProvider>,
  );
};

// The block starts collapsed (AD-312): its buttons are queried with `hidden`.
describe('CourtDivisionSuggestions (AD-321)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('mostra cada valor sugerido com "confirmado por N"', () => {
    renderSuggestions();
    const row = screen.getByText('(19) 3000-0000').closest('tr') as HTMLElement;
    expect(within(row).getByText(/Confirmado por 2 escritórios/)).toBeInTheDocument();
    expect(screen.getByText('(19) 3111-1111').closest('tr')).toHaveTextContent('Confirmado por 0 escritórios');
  });

  it('clicar em errado vota { correct: false } na sugestão', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    renderSuggestions();
    const row = screen.getByText('(19) 3111-1111').closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Errado', hidden: true }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/court-divisions/d1/suggestions/s2/vote', { correct: false }),
    );
  });

  it('clicar em correto vota { correct: true }', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    renderSuggestions();
    const row = screen.getByText('(19) 3111-1111').closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Correto', hidden: true }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/court-divisions/d1/suggestions/s2/vote', { correct: true }),
    );
  });

  it('sem permissão de atualizar não mostra os botões de voto', () => {
    renderSuggestions(false);
    expect(screen.queryByRole('button', { name: 'Correto', hidden: true })).toBeNull();
  });
});
