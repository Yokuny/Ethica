// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CourtDivisionRecord } from '@/query/court-division.js';
import { type SessionView, sessionQuery } from '@/query/session.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), sendFile: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useSearch: () => ({ id: 'd1' }),
    useLocation: () => ({ pathname: '/court-divisions/details' }),
    useMatches: () => [],
    useNavigate: () => vi.fn(),
    Link: ({ children }: { children?: ReactNode }) => <a href="/">{children}</a>,
  };
});

import { CourtDivisionDetailsPage } from './index.js';

const DIVISION: CourtDivisionRecord = {
  id: 'd1',
  courtType: 'labor',
  name: '1ª Vara do Trabalho de Campinas',
  court: 'TRT15',
  state: 'SP',
  city: 'Campinas',
  phones: '(19) 3000-0000',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const renderPage = (actions: string[]) => {
  api.get.mockImplementation(async (path: string) => ({
    success: true,
    data: path.endsWith('/suggestions') ? [] : DIVISION,
  }));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, {
    user: { id: 'u1', name: 'Bia', email: 'bia@fielddesk.test' },
    role: ['operator'],
    permissions: { court_divisions: actions } as SessionView['permissions'],
  } satisfies SessionView);
  render(
    <QueryClientProvider client={queryClient}>
      <CourtDivisionDetailsPage />
    </QueryClientProvider>,
  );
};

describe('CourtDivisionDetailsPage (AD-331)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('mostra a vara com os contatos na faixa; sem update não há formulário', async () => {
    renderPage(['view']);
    expect(await screen.findByText(DIVISION.name)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/court-divisions/d1');
    expect(screen.getByText('(19) 3000-0000')).toBeInTheDocument();
    expect(screen.getAllByText('Não preenchido').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Salvar' })).not.toBeInTheDocument();
  });

  it('Salvar sugere só o que mudou e grava a nota do escritório à parte', async () => {
    api.patch.mockResolvedValue({ success: true, data: DIVISION });
    api.put.mockResolvedValue({ success: true });
    renderPage(['view', 'update']);
    await screen.findByText(DIVISION.name);
    fireEvent.change(screen.getByLabelText('Telefones'), { target: { value: '(19) 3111-1111' } });
    fireEvent.change(screen.getByLabelText('Nota do escritório'), { target: { value: 'balcão às 13h' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0] as HTMLElement);
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/court-divisions/d1/note', { text: 'balcão às 13h' }));
    expect(api.patch).toHaveBeenCalledWith('/court-divisions/d1', { phones: '(19) 3111-1111' });
  });
});
