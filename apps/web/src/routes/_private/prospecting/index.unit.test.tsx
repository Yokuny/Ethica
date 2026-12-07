// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { Practice } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountKeys } from '@/query/account.js';
import { type SessionView, sessionQuery } from '@/query/session.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api, apiUrl: (path: string) => path }));

const router = vi.hoisted(() => ({ navigate: vi.fn(), search: {} as Record<string, unknown> }));
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useSearch: () => router.search,
    useNavigate: () => router.navigate,
    useLocation: () => ({ pathname: '/prospecting' }),
    useMatches: () => [],
    useRouter: () => ({ history: { back: vi.fn() } }),
    Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
  };
});

import { ProspectingPage } from './index.js';

const SESSION: SessionView = {
  user: { id: 'u1', name: 'Bia', email: 'bia@fielddesk.test' },
  role: ['operator'],
  permissions: { prospecting: ['view'] } as SessionView['permissions'],
};

const renderPage = (practice: Practice, tab?: string) => {
  router.search = { page: 1, limit: 20, scope: 'mine', tab };
  api.get.mockResolvedValue({ success: true, data: { items: [], total: 0 } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, SESSION);
  queryClient.setQueryData(accountKeys.profile, { name: 'Bia', practice });
  render(
    <QueryClientProvider client={queryClient}>
      <ProspectingPage />
    </QueryClientProvider>,
  );
};

const listRead = () => String(api.get.mock.calls.at(-1)?.[0]).split('?')[0];

describe('ProspectingPage', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([
    ['technical_assistant', undefined, [], '/prospecting/assistance'],
    ['court_expert', undefined, [], '/prospecting/expert'],
    ['both', undefined, ['Para assistente técnico', 'Para perito'], '/prospecting/assistance'],
    ['none', undefined, ['Para assistente técnico', 'Para perito'], '/prospecting/assistance'],
    ['both', 'expert', ['Para assistente técnico', 'Para perito'], '/prospecting/expert'],
    // A tab the practice does not read falls back to the one it reads.
    ['technical_assistant', 'expert', [], '/prospecting/assistance'],
  ] as const)('atuação %s, aba %s: abas %j, lista %s', async (practice, tab, tabs, path) => {
    renderPage(practice, tab);
    await waitFor(() => expect(listRead()).toBe(path));
    expect(screen.queryAllByRole('tab').map((element) => element.textContent)).toEqual(tabs);
    if (tabs.length) {
      const selected = path.endsWith('expert') ? 'Para perito' : 'Para assistente técnico';
      expect(screen.getByRole('tab', { name: selected })).toHaveAttribute('aria-selected', 'true');
    }
  });
});
