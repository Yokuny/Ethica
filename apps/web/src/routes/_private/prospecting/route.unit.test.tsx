// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SessionView, sessionQuery } from '@/query/session.js';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ get: getMock }));
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Outlet: () => <p>lists</p>,
  useLocation: () => ({ pathname: '/prospecting' }),
  useMatches: () => [],
  useRouter: () => ({ history: { back: vi.fn() } }),
  Link: ({ children }: { children?: unknown }) => <a href="/">{children as string}</a>,
}));

const { ProspectingLayout } = await import('./route.js');

const renderLayout = (prospectingUntil?: string) => {
  const session: SessionView = {
    tenant: { id: 't1', name: 'Escritório', status: 'active', prospectingUntil },
    user: { id: 'u1', name: 'Bia', email: 'bia@fielddesk.test' },
    role: ['operator'],
  };
  const queryClient = new QueryClient();
  queryClient.setQueryData(sessionQuery.queryKey, session);
  render(
    <QueryClientProvider client={queryClient}>
      <ProspectingLayout />
    </QueryClientProvider>,
  );
};

describe('layout da Prospecção (AD-329)', () => {
  afterEach(() => cleanup());

  it('sem o pacote completo mostra a oferta no lugar das listas, sem chamar a API', () => {
    renderLayout('2020-01-01T03:00:00.000Z');
    expect(screen.getByText('Prospecção de novos serviços')).toBeInTheDocument();
    expect(screen.queryByText('lists')).not.toBeInTheDocument();
    expect(getMock).not.toHaveBeenCalled();
  });

  it('com o pacote mostra as listas', () => {
    renderLayout('2999-01-01T03:00:00.000Z');
    expect(screen.getByText('lists')).toBeInTheDocument();
  });
});
