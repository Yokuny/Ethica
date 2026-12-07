// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import type { ProcessDetail } from '@/query/prospecting.js';
import { type SessionView, sessionQuery } from '@/query/session.js';
import { activeUsersQuery } from '@/query/user.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

const PROCESS_NUMBER = '0001234-56.2025.5.15.0001';
const router = vi.hoisted(() => ({ navigate: vi.fn(), back: vi.fn(), canGoBack: false }));
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useSearch: () => ({ processNumber: '0001234-56.2025.5.15.0001' }),
    useNavigate: () => router.navigate,
    useRouter: () => ({ history: { back: router.back } }),
    useCanGoBack: () => router.canGoBack,
    useLocation: () => ({ pathname: '/prospecting/details' }),
    useMatches: () => [],
    Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
  };
});

import { ProspectingDetailsPage } from './index.js';

const today = formatDisplayDate(new Date());
const USER_ID = '6650a1b2c3d4e5f6a7b8c9d0';

const PROCESS: ProcessDetail = {
  processNumber: PROCESS_NUMBER,
  court: 'TRT15',
  courtType: 'labor',
  className: 'Ação Trabalhista',
  orgName: '1ª VT de Campinas',
  division: { id: 'd1', name: '1ª Vara do Trabalho', city: 'Campinas', state: 'SP' },
  stage: { stage: 'examination_ordered', day: '2026-11-25', closesOn: '2026-12-10' },
  stages: [{ stage: 'examination_ordered', day: '2026-11-25', closesOn: '2026-12-10', cancelled: false }],
  specialties: [],
  parties: [
    { name: 'Maria Souza', side: 'plaintiff', workedWith: 0 },
    { name: 'Empresa X', side: 'defendant', workedWith: 1 },
  ],
  lawyers: [{ name: 'Ana Lima', oab: '123.456', state: 'SP', side: 'plaintiff', workedWith: 2 }],
  experts: [{ name: 'Carlos Perito', reserve: false }],
  impediment: 'possible',
  publications: [{ id: 'p1', day: '2026-11-25', text: 'Determino a perícia.', cancelled: false }],
  lead: { status: 'analyzing', user: { id: USER_ID, name: 'Bia' }, followUpOn: today },
};

const session = (actions: string[], caseActions: string[] = []): SessionView => ({
  user: { id: USER_ID, name: 'Bia', email: 'bia@fielddesk.test' },
  role: ['operator'],
  permissions: { prospecting: actions, expert_cases: caseActions } as SessionView['permissions'],
});

const renderPage = (actions = ['view', 'update'], caseActions: string[] = [], data: unknown = PROCESS) => {
  api.get.mockResolvedValue({ success: true, data });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, session(actions, caseActions));
  queryClient.setQueryData(activeUsersQuery.queryKey, [{ id: USER_ID, name: 'Bia' }]);
  render(
    <QueryClientProvider client={queryClient}>
      <ProspectingDetailsPage />
    </QueryClientProvider>,
  );
};

describe('ProspectingDetailsPage', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('mostra o processo, as partes e os advogados com os atalhos de busca', async () => {
    renderPage(['view']);
    expect(await screen.findByText(PROCESS_NUMBER)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/prospecting/leads/${encodeURIComponent(PROCESS_NUMBER)}`);
    expect(screen.getByText('1ª Vara do Trabalho · Campinas/SP')).toBeInTheDocument();
    expect(screen.getByText('Possível impedimento')).toBeInTheDocument();
    // AD-344: a dot with the details in the tooltip, on the party and on the lawyer the office worked with.
    expect(
      screen.getByLabelText('Possível impedimento · Já trabalhamos juntos (1)', { selector: 'span' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Retorno hoje')).toBeInTheDocument();
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getAllByText('Reclamante').length).toBeGreaterThan(0);
    expect(
      screen.getByLabelText('Possível impedimento · Já trabalhamos juntos (2)', { selector: 'span' }),
    ).toBeInTheDocument();
    // The blocks start collapsed (AD-312): the links are there, hidden until opened.
    const google = screen.getByRole('link', { name: 'Google', hidden: true });
    expect(google).toHaveAttribute('target', '_blank');
    expect(google).toHaveAttribute('rel', 'noopener noreferrer');
    expect(google.getAttribute('href')).toBe(
      `https://www.google.com/search?q=${encodeURIComponent('"Ana Lima" OAB 123.456')}`,
    );
    // Without `update` there is no form nor "Salvar".
    expect(screen.queryByRole('button', { name: 'Salvar' })).not.toBeInTheDocument();
  });

  it('sem vara e sem etapa aberta mostra o órgão e traços', async () => {
    renderPage(['view'], [], { ...PROCESS, division: undefined, stage: undefined, lead: undefined });
    expect(await screen.findByText('1ª VT de Campinas')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('salva a oportunidade pelo Salvar e fica na página; sem create e delete não há Fechar nem Descartar', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    renderPage();
    await screen.findByText(PROCESS_NUMBER);
    expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Descartar' })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0] as HTMLElement);
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/prospecting/leads/${encodeURIComponent(PROCESS_NUMBER)}`, {
        status: 'analyzing',
        userId: USER_ID,
        notes: '',
        proposalCents: null,
        followUpOn: today,
        specialty: null,
        stage: null,
      }),
    );
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('o responsável pode ser apagado e vai como null', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ success: true, data: {} });
    renderPage();
    await screen.findByText(PROCESS_NUMBER);
    await user.click(screen.getByLabelText('Responsável'));
    await user.click(await screen.findByRole('option', { name: 'Não informado' }));
    await user.click(screen.getAllByRole('button', { name: 'Salvar' })[0] as HTMLElement);
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]?.[1]).toMatchObject({ userId: null, status: 'analyzing' });
  });

  it('Fechar também exige poder cadastrar serviço; Descartar abre a lista quando a página foi aberta direto', async () => {
    api.post.mockResolvedValue({ success: true, data: {} });
    renderPage(['view', 'update', 'create', 'delete'], ['view']);
    await screen.findByText(PROCESS_NUMBER);
    expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/prospecting' }));
    expect(api.post).toHaveBeenCalledWith(`/prospecting/leads/${encodeURIComponent(PROCESS_NUMBER)}/discard`);
  });

  it('Descartar volta à lista como estava (aba e filtros) quando veio dela', async () => {
    api.post.mockResolvedValue({ success: true, data: {} });
    router.canGoBack = true;
    renderPage(['view', 'update', 'delete']);
    await screen.findByText(PROCESS_NUMBER);
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(router.navigate).not.toHaveBeenCalled();
    router.canGoBack = false;
  });

  it('com create, Fechar pergunta o lado e abre o cadastro do serviço', async () => {
    renderPage(['view', 'update', 'create', 'delete'], ['view', 'create']);
    await screen.findByText(PROCESS_NUMBER);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reclamada' }));
    expect(router.navigate).toHaveBeenCalledWith({
      to: '/expert-cases/add',
      search: { lead: PROCESS_NUMBER, client: 'defendant' },
    });
  });
});
