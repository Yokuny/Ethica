// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { effectivePermissions } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CaseRecord } from '@/query/case.js';
import type { NotificationRecord } from '@/query/notification.js';
import { sessionQuery } from '@/query/session.js';
import { CaseDetailsView } from './case-details-view.js';

// The party name links to its record; the router is out of the test.
vi.mock('@/components/app-link.js', () => ({
  AppLink: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

// Partnership with only the contractor's name: the other contractor fields and the notes are empty.
const legalCase = {
  id: 'c1',
  serviceType: 'partnership',
  subject: 'Vistoria de imóvel urbano',
  contractor: { name: 'Mestre' },
  parties: [],
  phase: 'hired',
  status: 'active',
  movements: [],
  attachments: [],
} as unknown as CaseRecord;

describe('CaseDetailsView — not filled last (AD-238)', () => {
  afterEach(() => cleanup());

  it('keeps the empty fields in their group, after the filled ones, marked "Não preenchido"', async () => {
    const user = userEvent.setup();
    render(<CaseDetailsView legalCase={legalCase} canSeeFinance={false} />);

    await user.click(screen.getByRole('button', { name: 'Dados do contratante' }));
    const rows = within(screen.getByRole('region', { name: 'Dados do contratante' })).getAllByRole('row');
    const labels = rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent);
    expect(labels.indexOf('Nome / razão social')).toBeLessThan(labels.indexOf('CPF/CNPJ'));
    expect(within(rows.at(-1) as HTMLElement).getByText('Não preenchido')).toBeInTheDocument();
  });

  it('turns a group with nothing filled into an empty block marked "Não preenchido"', () => {
    render(<CaseDetailsView legalCase={legalCase} canSeeFinance={false} />);

    const notes = screen.getByRole('region', { name: 'Observações' });
    expect(notes).toHaveClass('order-last');
    expect(within(notes).getByText('Não preenchido')).toBeInTheDocument();
  });
});

describe('CaseDetailsView — assistência técnica com processo (AD-327)', () => {
  afterEach(() => cleanup());

  it('shows the court and the parties beside the contractor when filled', () => {
    const assistance = {
      ...legalCase,
      serviceType: 'technical_assistance',
      processNumber: '0001234-56.2025.5.15.0001',
      court: 'TRT15',
      division: '1ª Vara do Trabalho de Campinas',
      parties: [{ partyId: 'p1', side: 'defendant', type: 'party', name: 'Empresa X Ltda', client: true }],
    } as unknown as CaseRecord;
    render(<CaseDetailsView legalCase={assistance} canSeeFinance={false} />);

    expect(screen.getByRole('region', { name: 'Dados do contratante' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Juízo' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Partes' })).toBeInTheDocument();
  });

  it('a partnership keeps only the contractor', () => {
    render(<CaseDetailsView legalCase={{ ...legalCase, court: 'TRT15' } as CaseRecord} canSeeFinance={false} />);

    expect(screen.queryByRole('region', { name: 'Juízo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Partes' })).not.toBeInTheDocument();
  });
});

describe('CaseDetailsView — sugestão no campo (AD-318)', () => {
  afterEach(() => cleanup());

  const expertCase = {
    ...legalCase,
    serviceType: 'expert_examination',
    courtType: 'labor',
    court: 'TRT16',
    phase: 'drafting_report',
    contractor: undefined,
  } as unknown as CaseRecord;
  const suggestion = (id: string, proposal: NotificationRecord['proposal']): NotificationRecord => ({
    id,
    kind: 'suggestion',
    module: 'expert_cases',
    source: 'datajud',
    open: true,
    date: '2026-11-20',
    status: 'pending',
    caseId: 'c1',
    proposal,
    evidence: {
      court: 'TRT16',
      movement: { key: id, code: 272, name: 'Suspensão', at: '2026-11-20T10:00:00Z', complements: [] },
    },
    createdAt: '2026-11-21T10:00:00Z',
  });
  const suggestions = [
    suggestion('s1', { target: 'case_status', value: 'suspended' }),
    suggestion('s2', { target: 'case_fill', division: '1ª Vara do Trabalho de São Luís', docketingDate: '2025-03-10' }),
  ];
  const renderView = (reveal: number, onReveal = () => undefined) => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(sessionQuery.queryKey, {
      tenant: { id: 't1', name: 'Perícias Silva', status: 'active', automationUntil: '2099-01-01T00:00:00Z' },
      user: { id: 'u1', name: 'Ana', email: 'ana@pericias.com' },
      role: ['admin'],
      permissions: effectivePermissions(['admin']),
    });
    return render(
      <QueryClientProvider client={queryClient}>
        <CaseDetailsView
          legalCase={expertCase}
          canSeeFinance={false}
          suggestions={suggestions}
          reveal={reveal}
          onReveal={onReveal}
        />
      </QueryClientProvider>,
    );
  };

  it('before the click, the button beside the data asks the page to show them', async () => {
    const onReveal = vi.fn();
    renderView(0, onReveal);
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    await userEvent.setup().click(screen.getAllByRole('button', { name: /Sugestão/ })[0] as HTMLElement);
    expect(onReveal).toHaveBeenCalledWith('case_status');
  });

  it('after the click, the new value stands in the field, the block opens and the decision shows once each', () => {
    const { container } = renderView(1);
    expect(screen.getByText('Suspenso')).toBeInTheDocument();
    expect(screen.getByText('Ativo').tagName).toBe('DEL');
    const court = screen.getByRole('region', { name: 'Juízo' });
    expect(within(court).getByText('1ª Vara do Trabalho de São Luís')).toBeVisible();
    expect(within(court).getByText('10 mar 2025')).toBeVisible();
    expect(within(court).getAllByRole('button', { name: 'Aprovar' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Aprovar' })).toHaveLength(2);
    expect(container.querySelector('[data-suggestion]')).toHaveTextContent('Suspenso');
  });
});
