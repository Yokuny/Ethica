// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SearchParamError } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { sessionQuery } from '@/query/session.js';
import { ErrorScreen } from './error-screen.js';

const invalidate = vi.fn();
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useRouter: () => ({ invalidate }),
}));

const renderScreen = (
  session: boolean,
  reset = vi.fn(),
  error: unknown = new Error("Cannot read properties of undefined (reading 'name')"),
) => {
  const queryClient = new QueryClient();
  if (session)
    queryClient.setQueryData(sessionQuery.queryKey, {
      user: { id: 'u1', name: 'Ana', email: 'ana@perita.com' },
      role: ['operator'],
    });
  render(
    <QueryClientProvider client={queryClient}>
      <ErrorScreen error={error as Error} reset={reset} />
    </QueryClientProvider>,
  );
  return reset;
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ErrorScreen (AD-354)', () => {
  it('shows the message and tries again', () => {
    const reset = renderScreen(true);

    expect(screen.getByText('Esta página não pôde ser exibida')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(reset).toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalled();
  });

  it('opens the feedback dialog as a problem with the error already in, for who is signed in', async () => {
    renderScreen(true);

    fireEvent.click(screen.getByRole('button', { name: 'Enviar este erro' }));

    expect(await screen.findByRole('heading', { name: 'Reportar um problema' })).toBeInTheDocument();
    expect(screen.getByText("Cannot read properties of undefined (reading 'name')")).toBeInTheDocument();
  });

  it('names the refused fields of an invalid link instead of the raw Zod issues', async () => {
    const zodError = z.object({ id: z.string(), page: z.number() }).safeParse({ page: 'x' }).error;
    renderScreen(true, vi.fn(), new SearchParamError(zodError?.message, { cause: zodError }));

    fireEvent.click(screen.getByRole('button', { name: 'Enviar este erro' }));

    expect(await screen.findByText('Link inválido. Campos: id, page')).toBeInTheDocument();
    expect(screen.queryByText(/invalid_type/)).toBeNull();
  });

  it('offers only to try again without a session', () => {
    renderScreen(false);

    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar este erro' })).toBeNull();
  });
});
