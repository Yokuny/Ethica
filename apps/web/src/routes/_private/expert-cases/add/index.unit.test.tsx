// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { CreateCase } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SessionView, sessionQuery } from '@/query/session.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const LEAD = '0001234-56.2025.5.15.0001';
const router = vi.hoisted(() => ({ navigate: vi.fn(), search: {} as Record<string, unknown> }));
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useSearch: () => router.search,
    useNavigate: () => router.navigate,
    useLocation: () => ({ pathname: '/expert-cases/add' }),
    useMatches: () => [],
    useRouter: () => ({ history: { back: vi.fn() } }),
    Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
  };
});

import { CaseAddPage } from './index.js';

// What GET /prospecting/leads/:processNumber/prefill returns (already cut to the case limits by the API).
const PREFILL: CreateCase = {
  serviceType: 'technical_assistance',
  phase: 'assistance_fee_proposal',
  processNumber: LEAD,
  courtType: 'labor',
  court: 'TRT15',
  division: '1ª Vara do Trabalho de Campinas',
  district: 'Campinas',
  subject: 'Ação Trabalhista',
  parties: [
    { side: 'plaintiff', type: 'party', name: 'Maria Souza' },
    { side: 'defendant', type: 'lawyer', name: 'Rui Alves', oab: 'SP654321' },
    { side: 'defendant', type: 'party', name: 'Empresa X Ltda' },
  ],
};

const SESSION: SessionView = {
  user: { id: 'u1', name: 'Bia', email: 'bia@fielddesk.test' },
  role: ['admin'],
  permissions: {},
};

const renderPage = () => {
  router.search = { lead: LEAD, client: 'defendant' };
  api.get.mockImplementation(async (path: string) =>
    path.endsWith('/prefill') ? { success: true, data: PREFILL } : { success: true, data: [] },
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, SESSION);
  render(
    <QueryClientProvider client={queryClient}>
      <CaseAddPage />
    </QueryClientProvider>,
  );
};

describe('CaseAddPage com oportunidade da Prospecção', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('preenche com o processo, marca o cliente do lado escolhido e fecha a oportunidade ao salvar', async () => {
    api.post.mockImplementation(async (path: string) =>
      path === '/expert-cases' ? { success: true, data: { id: 'case1' } } : { success: true, data: {} },
    );
    renderPage();
    expect((await screen.findAllByDisplayValue('Empresa X Ltda')).length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith(`/prospecting/leads/${encodeURIComponent(LEAD)}/prefill`);
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0] as HTMLElement);

    await waitFor(() => expect(router.navigate).toHaveBeenCalled());
    const [, created] = api.post.mock.calls.find(([path]) => path === '/expert-cases') ?? [];
    expect(created).toMatchObject({
      serviceType: 'technical_assistance',
      processNumber: LEAD,
      court: 'TRT15',
      contractor: { name: 'Empresa X Ltda' },
      parties: [
        { side: 'plaintiff', type: 'party', name: 'Maria Souza' },
        { side: 'defendant', type: 'lawyer', name: 'Rui Alves', oab: 'SP654321' },
        { side: 'defendant', type: 'party', name: 'Empresa X Ltda', client: true },
      ],
    });
    expect(created.parties[0].client).toBeUndefined();
    expect(api.post).toHaveBeenCalledWith(`/prospecting/leads/${encodeURIComponent(LEAD)}/close`, {
      caseId: 'case1',
      client: 'defendant',
    });
    expect(router.navigate).toHaveBeenCalledWith({ to: '/expert-cases/details', search: { id: 'case1' } });
  });

  it('mostra o processo, a vara e as partes além do contratante, com o número opcional (AD-327)', async () => {
    renderPage();
    expect(await screen.findByDisplayValue(LEAD)).toBeInTheDocument();
    expect(screen.getByDisplayValue('TRT15')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1ª Vara do Trabalho de Campinas')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText('Dados do contratante')).toBeInTheDocument();
    expect(screen.getByText('Partes')).toBeInTheDocument();
    expect(screen.getByText('Número do processo').textContent).toBe('Número do processo');
    expect(screen.getByText('Tribunal').textContent).toBe('Tribunal');
  });

  it('se fechar a oportunidade falha, o serviço fica salvo, a tela avisa e segue para o serviço', async () => {
    api.post.mockImplementation(async (path: string) =>
      path === '/expert-cases'
        ? { success: true, data: { id: 'case1' } }
        : { success: false, message: 'Esta solicitação já foi usada com outros dados.' },
    );
    renderPage();
    await screen.findAllByDisplayValue('Empresa X Ltda');
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0] as HTMLElement);
    await waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith({ to: '/expert-cases/details', search: { id: 'case1' } }),
    );
    expect(toast.error).toHaveBeenCalledWith(
      'Serviço salvo, mas a oportunidade não foi fechada. Feche-a pela Prospecção.',
    );
  });
});

describe('CaseAddPage com "Cadastrar serviço" da Prospecção (Para perito)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('abre com o processo, o tribunal, a justiça, a perícia e a nomeação, sem ler oportunidade', async () => {
    router.search = {
      processNumber: '0001234-56.2025.8.26.0100',
      court: 'TJSP',
      courtType: 'civil',
      serviceType: 'expert_examination',
      nominationDate: '2026-11-25',
    };
    api.get.mockResolvedValue({ success: true, data: [] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    queryClient.setQueryData(sessionQuery.queryKey, SESSION);
    render(
      <QueryClientProvider client={queryClient}>
        <CaseAddPage />
      </QueryClientProvider>,
    );
    expect(await screen.findByDisplayValue('0001234-56.2025.8.26.0100')).toBeInTheDocument();
    expect(screen.getByDisplayValue('TJSP')).toBeInTheDocument();
    expect(
      screen.queryByText('Formulário preenchido com o processo da Prospecção. Confira os campos antes de salvar.'),
    ).not.toBeInTheDocument();
    expect(api.get.mock.calls.some(([path]) => String(path).startsWith('/prospecting'))).toBe(false);

    // The court type (Esfera) and the nomination day come from the publication.
    expect(screen.getByText('Cível')).toBeInTheDocument();
    expect(screen.getByText('25 nov 2026')).toBeInTheDocument();
  });

  it('a parceria segue só com o contratante, sem processo nem partes', async () => {
    router.search = { serviceType: 'partnership' };
    api.get.mockResolvedValue({ success: true, data: [] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    queryClient.setQueryData(sessionQuery.queryKey, SESSION);
    render(
      <QueryClientProvider client={queryClient}>
        <CaseAddPage />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Dados do contratante')).toBeInTheDocument();
    expect(screen.queryByText('Número do processo')).not.toBeInTheDocument();
    expect(screen.queryByText('Partes')).not.toBeInTheDocument();
  });

  it('uma oportunidade sem o lado do cliente é ignorada: o cadastro é o normal', async () => {
    router.search = { lead: LEAD, processNumber: '0001234-56.2025.8.26.0100', court: 'TJSP' };
    api.get.mockResolvedValue({ success: true, data: [] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    queryClient.setQueryData(sessionQuery.queryKey, SESSION);
    render(
      <QueryClientProvider client={queryClient}>
        <CaseAddPage />
      </QueryClientProvider>,
    );
    expect(await screen.findByDisplayValue('0001234-56.2025.8.26.0100')).toBeInTheDocument();
    expect(api.get.mock.calls.some(([path]) => String(path).startsWith('/prospecting'))).toBe(false);
  });
});
