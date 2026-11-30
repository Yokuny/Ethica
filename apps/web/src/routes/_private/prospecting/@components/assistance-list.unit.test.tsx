// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import type { AssistanceItem } from '@/query/prospecting.js';
import { type SessionView, sessionQuery } from '@/query/session.js';
import { activeUsersQuery } from '@/query/user.js';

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
  parties: [
    { name: 'Maria Souza', side: 'plaintiff' },
    { name: 'Empresa X', side: 'defendant' },
  ],
  lawyers: [{ name: 'Ana Lima', oab: '123.456', state: 'SP', side: 'plaintiff', workedWith: 2 }],
  experts: [{ name: 'Carlos Perito', reserve: false }],
  impediment: 'possible',
  lead: { status: 'analyzing', user: { id: '6650a1b2c3d4e5f6a7b8c9d0', name: 'Bia' }, followUpOn: today },
};

const session = (actions: string[], caseActions: string[] = []): SessionView => ({
  user: { id: '6650a1b2c3d4e5f6a7b8c9d0', name: 'Bia', email: 'bia@ethica.test' },
  role: ['operator'],
  permissions: { prospecting: actions, expert_cases: caseActions } as SessionView['permissions'],
});

// The dialog's ✕ is also named "Fechar": the action is the button that shows the text.
const action = (dialog: HTMLElement, name: string) =>
  within(dialog)
    .queryAllByRole('button', { name })
    .find((button) => button.textContent === name);

const renderList = (data: unknown, actions = ['view', 'update'], caseActions: string[] = []) => {
  api.get.mockResolvedValue({ success: true, data });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, session(actions, caseActions));
  queryClient.setQueryData(activeUsersQuery.queryKey, [{ id: '6650a1b2c3d4e5f6a7b8c9d0', name: 'Bia' }]);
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

  it('mostra as colunas, os selos e os atalhos de busca do advogado', async () => {
    renderList({ items: [ITEM], total: 1 });
    expect(await screen.findByText(ITEM.processNumber)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/prospecting/assistance?page=1&limit=20&scope=mine');
    for (const header of ['Etapa', 'Especialidade', 'Advogados', 'Situação']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(screen.getByText('Perícia determinada')).toBeInTheDocument();
    expect(screen.getByText('Especialidade a confirmar')).toBeInTheDocument();
    expect(screen.getByText('Possível impedimento')).toBeInTheDocument();
    expect(screen.getByText('Retorno hoje')).toBeInTheDocument();
    expect(screen.getByText('Já trabalhamos juntos (2)')).toBeInTheDocument();
    expect(screen.getByText('Campinas/SP · 92 km')).toBeInTheDocument();
    expect(screen.getByText('Reclamante')).toBeInTheDocument();
    const google = screen.getByRole('link', { name: 'Google' });
    expect(google).toHaveAttribute('target', '_blank');
    expect(google).toHaveAttribute('rel', 'noopener noreferrer');
    expect(google.getAttribute('href')).toBe(
      `https://www.google.com/search?q=${encodeURIComponent('"Ana Lima" OAB 123.456')}`,
    );
    expect(screen.getByRole('link', { name: 'LinkedIn' }).getAttribute('href')).toContain(
      encodeURIComponent('site:linkedin.com'),
    );
  });

  it('sem área mostra o convite para cadastrar', async () => {
    renderList({ items: [], total: 0, needsArea: true });
    expect(await screen.findByText('Cadastre sua área')).toBeInTheDocument();
    expect(screen.getByText('Todo o escritório')).toBeInTheDocument();
  });

  it('a linha abre o funil; sem create e delete não há Fechar nem Descartar, e salvar limpa o vazio', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    renderList({ items: [ITEM], total: 1 });
    fireEvent.click(await screen.findByText(ITEM.processNumber));
    const dialog = await screen.findByRole('dialog');
    expect(action(dialog, 'Fechar')).toBeUndefined();
    expect(within(dialog).queryByRole('button', { name: 'Descartar' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/prospecting/leads/${encodeURIComponent(ITEM.processNumber)}`, {
        status: 'analyzing',
        userId: '6650a1b2c3d4e5f6a7b8c9d0',
        notes: '',
        proposalCents: null,
        followUpOn: today,
        specialty: null,
        stage: null,
      }),
    );
  });

  it('o responsável pode ser apagado e vai como null', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ success: true, data: {} });
    renderList({ items: [ITEM], total: 1 });
    await user.click(await screen.findByText(ITEM.processNumber));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Responsável'));
    await user.click(await screen.findByRole('option', { name: 'Não informado' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]?.[1]).toMatchObject({ userId: null, status: 'analyzing' });
  });

  it('Fechar também exige poder cadastrar serviço', async () => {
    renderList({ items: [ITEM], total: 1 }, ['view', 'update', 'create', 'delete'], ['view']);
    fireEvent.click(await screen.findByText(ITEM.processNumber));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Descartar' })).toBeInTheDocument();
    expect(action(dialog, 'Fechar')).toBeUndefined();
  });

  it('com create e delete, Fechar pergunta o lado e abre o cadastro do serviço', async () => {
    renderList({ items: [ITEM], total: 1 }, ['view', 'update', 'create', 'delete'], ['view', 'create']);
    fireEvent.click(await screen.findByText(ITEM.processNumber));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Descartar' })).toBeInTheDocument();
    fireEvent.click(action(dialog, 'Fechar') as HTMLElement);
    fireEvent.click(await screen.findByRole('button', { name: 'Reclamada' }));
    expect(router.navigate).toHaveBeenCalledWith({
      to: '/expert-cases/add',
      search: { lead: ITEM.processNumber, client: 'defendant' },
    });
  });
});
