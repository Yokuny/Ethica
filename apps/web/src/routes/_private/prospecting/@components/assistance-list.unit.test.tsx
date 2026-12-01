// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import type { AssistanceItem } from '@/query/prospecting.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

const router = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useSearch: () => ({ page: 1, limit: 20, scope: 'mine' }),
    useNavigate: () => router.navigate,
    Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
  };
});

import { AssistanceList } from './assistance-list.js';

const today = formatDisplayDate(new Date());

const ITEM: AssistanceItem = {
  processNumber: '0001234-56.2025.5.15.0001',
  court: 'TRT15',
  courtType: 'labor',
  className: 'Ação Trabalhista',
  division: { id: 'd1', name: '1ª Vara do Trabalho', city: 'Campinas', state: 'SP', distanceKm: 92 },
  stage: { stage: 'examination_ordered', day: '2026-11-25', closesOn: '2026-12-10' },
  specialties: [],
  experts: [{ name: 'Carlos Perito', reserve: false }],
  impediment: 'possible',
  lead: { status: 'analyzing', user: { id: '6650a1b2c3d4e5f6a7b8c9d0', name: 'Bia' }, followUpOn: today },
};

const renderList = (data: unknown) => {
  api.get.mockResolvedValue({ success: true, data });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AssistanceList />
    </QueryClientProvider>,
  );
};

describe('AssistanceList', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('mostra as colunas e os selos; partes e advogados ficam no detalhe', async () => {
    renderList({ items: [ITEM], total: 1 });
    expect(await screen.findByText(ITEM.processNumber)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/prospecting/assistance?page=1&limit=20&scope=mine');
    for (const header of ['Etapa', 'Especialidade', 'Situação']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    for (const header of ['Partes', 'Advogados']) {
      expect(screen.queryByRole('columnheader', { name: header })).not.toBeInTheDocument();
    }
    expect(screen.getByText('Perícia determinada')).toBeInTheDocument();
    expect(screen.getByText('Especialidade a confirmar')).toBeInTheDocument();
    expect(screen.getByText('Possível impedimento')).toBeInTheDocument();
    expect(screen.getByText('Retorno hoje')).toBeInTheDocument();
    expect(screen.getByText('Campinas/SP · 92 km')).toBeInTheDocument();
  });

  it('sem área mostra o convite para cadastrar', async () => {
    renderList({ items: [], total: 0, needsArea: true });
    expect(await screen.findByText('Cadastre sua área')).toBeInTheDocument();
    expect(screen.getByText('Todo o escritório')).toBeInTheDocument();
  });

  it('a linha abre o detalhe do processo', async () => {
    renderList({ items: [ITEM], total: 1 });
    fireEvent.click(await screen.findByText(ITEM.processNumber));
    expect(router.navigate).toHaveBeenCalledWith({
      to: '/prospecting/details',
      search: { processNumber: ITEM.processNumber },
    });
  });
});
