// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { type CourtTimeline, effectivePermissions } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { courtTimelineQuery } from '../../../../../query/automation.js';
import type { CaseRecord } from '../../../../../query/case.js';
import { sessionQuery } from '../../../../../query/session.js';
import { CaseMovements } from './case-movements.js';

vi.mock('@/components/app-link.js', () => ({
  AppLink: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

const legalCase = {
  id: 'c1',
  serviceType: 'expert_examination',
  processNumber: '0000101-11.2026.5.12.0001',
  movements: [{ id: 'm1', type: 'report_filed', data: '2026-10-20', notes: 'Protocolo 123' }],
} as unknown as CaseRecord;

const timeline: CourtTimeline = {
  movements: [{ key: 's', code: 272, name: 'Suspensão', at: '2026-09-01T10:00:00Z', complements: [] }],
  publications: [
    {
      id: 'p1',
      day: '2026-10-26',
      kind: 'Intimação',
      orgName: 'Vara do Trabalho de Blumenau',
      summary: 'DESPACHO Vistos. Defiro o prazo.',
      text: 'PODER JUDICIÁRIO. DESPACHO Vistos. Defiro o prazo. Intimem-se.',
      link: 'https://pje.example/documento',
    },
  ],
};

const renderMovements = (automation: boolean) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, {
    tenant: {
      id: 't1',
      name: 'Perícias Silva',
      status: 'active',
      ...(automation ? { automationUntil: new Date(Date.now() + 86_400_000).toISOString() } : {}),
    },
    user: { id: 'u1', name: 'Ana', email: 'ana@pericias.com' },
    role: ['admin'],
    permissions: effectivePermissions(['admin']),
  });
  if (automation) queryClient.setQueryData(courtTimelineQuery('c1').queryKey, timeline);
  render(
    <QueryClientProvider client={queryClient}>
      <CaseMovements legalCase={legalCase} />
    </QueryClientProvider>,
  );
};

describe('Movimentações do serviço (MVD-01)', () => {
  afterEach(cleanup);

  it('com a Automação, mostra as três origens por data e abre o texto inteiro da publicação', async () => {
    const user = userEvent.setup();
    renderMovements(true);
    await user.click(screen.getByRole('button', { name: 'Movimentações' }));

    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[2]?.textContent)).toEqual([
      'Diário de Justiça',
      'Lançada à mão',
      'TribunalGera aviso ou sugestão',
    ]);
    expect(within(rows[0] as HTMLElement).getByText(/DESPACHO Vistos\. Defiro o prazo\./)).toBeInTheDocument();

    await user.click(rows[0] as HTMLElement);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Intimem-se\./)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Abrir publicação' })).toHaveAttribute(
      'href',
      'https://pje.example/documento',
    );
  });

  it('sem a Automação, só as lançadas à mão e a oferta do plano', async () => {
    const user = userEvent.setup();
    renderMovements(false);
    await user.click(screen.getByRole('button', { name: 'Movimentações' }));

    expect(screen.getAllByRole('row').slice(1)).toHaveLength(1);
    expect(screen.getByText('Ver planos')).toBeInTheDocument();
  });
});
