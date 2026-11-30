// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ patch: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => api);
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const { AccountPracticeForm } = await import('./account-practice-form.js');

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('AccountPracticeForm', () => {
  it('shows the current practice and saves the chosen one', async () => {
    api.patch.mockResolvedValue({ success: true, data: { name: 'Ana', practice: 'none' } });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AccountPracticeForm profile={{ name: 'Ana', practice: 'court_expert' }} />
      </QueryClientProvider>,
    );

    expect(screen.getByLabelText(/Atuação/)).toHaveTextContent('Perito');
    await user.click(screen.getByLabelText(/Atuação/));
    await user.click(await screen.findByRole('option', { name: 'Não atua como técnico' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/me/profile', expect.objectContaining({ practice: 'none' })),
    );
  });
});
