// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { effectivePermissions } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { post } from '@/lib/api/client.api.js';
import type { NotificationRecord } from '../query/notification.js';
import { sessionQuery } from '../query/session.js';
import { SuggestionActions } from './suggestions-list.js';

vi.mock('@/lib/api/client.api.js', () => ({ post: vi.fn(), get: vi.fn(), patch: vi.fn(), del: vi.fn() }));

const suggestion: NotificationRecord = {
  id: 's1',
  kind: 'suggestion',
  module: 'expert_cases',
  source: 'datajud',
  open: true,
  date: '2026-11-20',
  status: 'pending',
  caseId: 'c1',
  proposal: { target: 'case_status', value: 'suspended' },
  createdAt: '2026-11-21T10:00:00Z',
};

const renderActions = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(sessionQuery.queryKey, {
    tenant: { id: 't1', name: 'Perícias Silva', status: 'active' },
    user: { id: 'u1', name: 'Ana', email: 'ana@pericias.com' },
    role: ['admin'],
    permissions: effectivePermissions(['admin']),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <SuggestionActions suggestion={suggestion} />
    </QueryClientProvider>,
  );
};

describe('rejeitar sugestão', () => {
  beforeEach(() => {
    vi.mocked(post).mockResolvedValue({ success: true, data: { ...suggestion, status: 'rejected', open: false } });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('pede o motivo antes de rejeitar e envia o que foi escrito', async () => {
    const user = userEvent.setup();
    renderActions();
    await user.click(screen.getByRole('button', { name: 'Rejeitar' }));
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByRole('textbox', { name: 'Motivo' }), 'Já estava suspenso');
    await user.click(screen.getAllByRole('button', { name: 'Rejeitar' }).at(-1) as HTMLElement);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/notifications/s1/reject', { reason: 'Já estava suspenso' }),
    );
  });

  it('sem motivo rejeita do mesmo jeito', async () => {
    const user = userEvent.setup();
    renderActions();
    await user.click(screen.getByRole('button', { name: 'Rejeitar' }));
    await user.click(screen.getAllByRole('button', { name: 'Rejeitar' }).at(-1) as HTMLElement);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/notifications/s1/reject', {}));
  });
});
