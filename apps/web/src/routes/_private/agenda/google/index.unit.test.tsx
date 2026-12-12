// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const getMock = vi.fn();
const postMock = vi.fn();
vi.mock('@/lib/api/client.api.js', () => ({ get: getMock, post: postMock, del: vi.fn() }));

const searchMock = vi.fn();
const navigateMock = vi.fn();
// Without <RouterProvider> the real hooks of the page frame throw; minimal mocks so the render does not break.
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useSearch: () => searchMock(),
    useNavigate: () => navigateMock,
    useLocation: () => ({ pathname: '/agenda/google' }),
    useMatches: () => [],
    useRouter: () => ({ history: { back: vi.fn() } }),
    Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  };
});

const { AgendaGooglePage } = await import('./index.js');

// Strict mode runs the effect twice: the test proves the code goes to the API only once.
const renderPage = () =>
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AgendaGooglePage />
      </QueryClientProvider>
    </StrictMode>,
  );

describe('AgendaGooglePage (GAG-01 AC-03)', () => {
  afterEach(() => {
    cleanup();
    getMock.mockReset();
    postMock.mockReset();
    searchMock.mockReset();
    navigateMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('vinculado: troca o código uma vez só e mostra o e-mail da conta', async () => {
    searchMock.mockReturnValue({ code: 'google-code', state: 'signed-state' });
    postMock.mockResolvedValue({
      success: true,
      data: { available: true, link: { googleEmail: 'perita@gmail.com', status: 'active', pending: true } },
    });

    renderPage();

    expect(await screen.findByText(/Google Agenda vinculado/)).toBeInTheDocument();
    expect(screen.getByText('perita@gmail.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir agenda' })).toHaveAttribute('href', '/agenda');
    expect(postMock).toHaveBeenCalledTimes(1);
    expect(postMock).toHaveBeenCalledWith('/agenda/calendar-link', { code: 'google-code', state: 'signed-state' });
    // The used code leaves the URL: a reload does not send it again.
    expect(navigateMock).toHaveBeenCalledWith({ to: '/agenda/google', search: {}, replace: true });
  });

  it('permissão recusada: não chama a API e oferece tentar de novo, que pede um novo vínculo', async () => {
    searchMock.mockReturnValue({ error: 'access_denied' });
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    postMock.mockResolvedValue({ success: true, data: { url: 'https://accounts.example/consent' } });

    renderPage();

    expect(screen.getByText('A permissão não foi concedida.')).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(postMock).toHaveBeenCalledWith('/agenda/calendar-link/authorization', {});
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://accounts.example/consent'));
  });

  it('erro: mostra a mensagem traduzida da API e tentar de novo', async () => {
    searchMock.mockReturnValue({ code: 'google-code', state: 'expired-state' });
    postMock.mockResolvedValue({ success: false, message: 'O pedido de vínculo venceu. Tente vincular de novo.' });

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('O pedido de vínculo venceu.');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it('aberta sem pedido (sem código): erro sem chamar a API', () => {
    searchMock.mockReturnValue({});

    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('O pedido de vínculo venceu.');
    expect(postMock).not.toHaveBeenCalled();
  });
});
