// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExpertItem } from '@/query/prospecting.js';
import { type SessionView, sessionQuery } from '@/query/session.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

const router = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    // `status` comes from the other tab: the expert list never sends it (the API is strict).
    useSearch: () => ({ page: 1, limit: 20, scope: 'office', status: 'new' }),
    useNavigate: () => router.navigate,
    Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
  };
});

import { ExpertList } from './expert-list.js';

const ITEM: ExpertItem = {
  id: 'pub1',
  processNumber: '0001234-56.2025.5.15.0001',
  court: 'TRT15',
  courtType: 'labor',
  className: 'Ação Trabalhista',
  day: '2026-11-25',
  link: 'https://example.test/certidao/1',
  orgName: '1ª VT de Campinas',
  division: { id: 'd1', name: '1ª Vara do Trabalho', city: 'Campinas', state: 'SP' },
  excerpt: 'Nomeio como perito o Sr. José Silva, que deverá apresentar o laudo.',
  matches: [
    { userId: 'u1', name: 'José Antônio da Silva', role: 'nominated', possibleHomonym: false },
    { userId: 'u2', name: 'Ana Lima', role: 'reserve', possibleHomonym: true },
  ],
  impediment: true,
};

const session = (caseActions: string[]): SessionView => ({
  user: { id: 'u1', name: 'José', email: 'jose@fielddesk.test' },
  role: ['operator'],
  permissions: { prospecting: ['view'], expert_cases: caseActions } as SessionView['permissions'],
});

const renderList = (data: unknown, caseActions: string[] = []) => {
  api.get.mockResolvedValue({ success: true, data });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, session(caseActions));
  render(
    <QueryClientProvider client={queryClient}>
      <ExpertList />
    </QueryClientProvider>,
  );
};

describe('ExpertList', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('mostra as pessoas, os selos e o trecho; partes e advogados ficam no detalhe', async () => {
    renderList({ items: [ITEM], total: 1 });
    expect(await screen.findByText(ITEM.processNumber)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/prospecting/expert?page=1&limit=20&scope=office');
    expect(screen.getByText('Nomeado(a)')).toBeInTheDocument();
    expect(screen.getByText('Na reserva')).toBeInTheDocument();
    expect(screen.getByText('Possível homônimo')).toBeInTheDocument();
    expect(screen.getByText('Impedimento')).toBeInTheDocument();
    expect(screen.getByText('TRT15 · 1ª Vara do Trabalho')).toBeInTheDocument();
    expect(screen.getByText(ITEM.excerpt)).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Advogados' })).not.toBeInTheDocument();
  });

  it('a linha abre o detalhe do processo; "Vi" não abre', async () => {
    renderList({ items: [ITEM], total: 1 });
    fireEvent.click(await screen.findByRole('button', { name: 'Vi' }));
    expect(router.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(ITEM.excerpt));
    expect(router.navigate).toHaveBeenCalledWith({
      to: '/prospecting/details',
      search: { processNumber: ITEM.processNumber },
    });
  });

  it('sem vara ligada mostra o órgão como veio; sem área, o convite', async () => {
    renderList({ items: [{ ...ITEM, division: undefined, impediment: false }], total: 1 });
    expect(await screen.findByText('TRT15 · 1ª VT de Campinas')).toBeInTheDocument();
    expect(screen.queryByText('Impedimento')).not.toBeInTheDocument();
    cleanup();
    renderList({ items: [], total: 0, needsArea: true });
    expect(await screen.findByText('Cadastre sua área')).toBeInTheDocument();
    expect(screen.getByText('Peritos do escritório')).toBeInTheDocument();
  });

  it('"Vi" fica no navegador e esmaece a linha', async () => {
    renderList({ items: [ITEM], total: 1 });
    const seen = await screen.findByRole('button', { name: 'Vi' });
    const row = seen.closest('tr') as HTMLElement;
    expect(row).not.toHaveAttribute('data-seen');
    fireEvent.click(seen);
    expect(localStorage.getItem('prospecting:seen:pub1')).toBe('1');
    expect(row).toHaveAttribute('data-seen');
    expect(seen).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(seen);
    expect(localStorage.getItem('prospecting:seen:pub1')).toBeNull();
    expect(row).not.toHaveAttribute('data-seen');
  });

  it('já visto em outra visita abre esmaecido', async () => {
    localStorage.setItem('prospecting:seen:pub1', '1');
    renderList({ items: [ITEM], total: 1 });
    expect((await screen.findByRole('button', { name: 'Vi' })).closest('tr')).toHaveAttribute('data-seen');
  });

  it('"Cadastrar serviço" só com expert_cases:create e leva ao cadastro com o processo', async () => {
    const user = userEvent.setup();
    renderList({ items: [ITEM], total: 1 });
    await user.click(await screen.findByRole('button', { name: 'Ações' }));
    expect(await screen.findByRole('menuitem', { name: 'Abrir publicação' })).toHaveAttribute('href', ITEM.link);
    expect(screen.queryByRole('menuitem', { name: 'Cadastrar serviço' })).not.toBeInTheDocument();
    cleanup();

    renderList({ items: [ITEM], total: 1 }, ['view', 'create']);
    await user.click(await screen.findByRole('button', { name: 'Ações' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cadastrar serviço' }));
    await waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith({
        to: '/expert-cases/add',
        search: {
          processNumber: ITEM.processNumber,
          court: 'TRT15',
          courtType: 'labor',
          serviceType: 'expert_examination',
          nominationDate: '2026-11-25',
        },
      }),
    );
    // The menu sits in the row: choosing an item does not also open the process page.
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });
});
