// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const getMock = vi.fn();
const navigateMock = vi.fn();
const postMock = vi.fn();
const searchMock = vi.fn(() => ({}));
vi.mock('@/lib/api/client.api.js', () => ({ get: getMock, post: postMock }));

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
    useSearch: () => searchMock(),
    useLocation: () => ({ pathname: '/billing' }),
    useMatches: () => [],
    useRouter: () => ({ history: { back: vi.fn() } }),
    // The breadcrumb link of the header needs a real router; out of scope here.
    Link: ({ children }: { children?: unknown }) => <a href="/">{children as string}</a>,
  };
});

// Embla (carousel) reads these browser APIs that jsdom lacks.
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', NoopObserver);
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
}));

const { BillingPage } = await import('./index.js');

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BillingPage />
    </QueryClientProvider>,
  );

describe('BillingPage (AD-230)', () => {
  afterEach(() => {
    cleanup();
    getMock.mockReset();
    postMock.mockReset();
    navigateMock.mockReset();
    searchMock.mockReset();
    searchMock.mockReturnValue({});
  });

  it('payment confirmed while on the page: enters the app (CHK-05)', async () => {
    getMock.mockResolvedValue({
      success: true,
      data: { firstPayment: false, trialAvailable: false, canPay: true, accessUntil: '2999-01-01T03:00:00.000Z' },
    });
    renderPage();
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith({ to: '/' }));
  });

  it('upgrade=prospecting: com a Automação em dia fica na página e mostra só o pacote completo (AD-329)', async () => {
    searchMock.mockReturnValue({ upgrade: 'prospecting' });
    getMock.mockResolvedValue({
      success: true,
      data: {
        firstPayment: false,
        trialAvailable: false,
        canPay: true,
        accessUntil: '2999-01-01T03:00:00.000Z',
        automationUntil: '2999-01-01T03:00:00.000Z',
      },
    });
    renderPage();
    expect(await screen.findByText('Prospecção de novos serviços')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /^Pagar / }).map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Pagar Mensal Completo', 'Pagar Anual Completo']);
    expect(screen.getAllByText(/R\$\s1\.224,00 cobrados uma vez por ano/).length).toBeGreaterThan(0);
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('new office: trial, monthly and yearly, the single month inside the monthly; paying opens the Asaas invoice (CHK-04, CHK-07, AD-250)', async () => {
    getMock.mockResolvedValue({ success: true, data: { firstPayment: true, trialAvailable: true, canPay: true } });
    postMock.mockResolvedValue({ success: true, data: { paymentId: 'pay_1', url: 'https://asaas/i/1' } });
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { assign }, configurable: true });
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Escolha seu plano')).toBeInTheDocument();
    // The comparison columns, one per card.
    expect(
      screen.getAllByRole('button', { name: /^Pagar / }).map((button) => button.getAttribute('aria-label')),
    ).toEqual([
      'Pagar Teste',
      'Pagar Mensal',
      'Pagar Anual',
      'Pagar Mensal + Automação',
      'Pagar Anual + Automação',
      'Pagar Mensal Completo',
      'Pagar Anual Completo',
    ]);

    // Price per month on every card: the trial is the first month (AD-247), the yearly against the monthly.
    expect(screen.getByText(/Economize R\$\s108,00/)).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s60,00$/, { selector: '.line-through' })).toBeInTheDocument();
    expect(screen.getByText('90% de desconto')).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s612,00 cobrados uma vez por ano/)).toHaveLength(2);
    expect(screen.getByText(/R\$\s51,00 por mês em vez de R\$\s60,00/)).toBeInTheDocument();
    // Monthly: everything of the trial plus the team.
    expect(screen.getByText('Tudo do Teste, e mais:')).toBeInTheDocument();
    expect(screen.getByText(/Convide quantas pessoas quiser/)).toBeInTheDocument();
    expect(screen.getByText('O teste renova sozinho?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Assinar o Anual' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/billing/pay', { plan: 'yearly' }));
    expect(assign).toHaveBeenCalledWith('https://asaas/i/1');
  });

  it('the trial asks the method; PIX opens the Field Desk screen (CHK-11, AD-251)', async () => {
    getMock.mockResolvedValue({ success: true, data: { firstPayment: true, trialAvailable: true, canPay: true } });
    postMock.mockResolvedValue({ success: true, data: { paymentId: 'pay_2', url: 'https://asaas/i/2' } });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Começar o teste' }));
    expect(await screen.findByText('Como você quer pagar?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^PIX/ }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/billing/pay', { plan: 'trial' }));
    expect(navigateMock).toHaveBeenCalledWith({
      to: '/billing/payment/$paymentId',
      params: { paymentId: 'pay_2' },
      search: { method: 'pix' },
    });
  });

  it('the single month paid by card goes to the Asaas invoice (CHK-11, AD-251)', async () => {
    getMock.mockResolvedValue({ success: true, data: { firstPayment: true, trialAvailable: true, canPay: true } });
    postMock.mockResolvedValue({ success: true, data: { paymentId: 'pay_2', url: 'https://asaas/i/2' } });
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { assign }, configurable: true });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Prefere boleto ou PIX? Pague um mês avulso' }));
    await user.click(await screen.findByRole('button', { name: /^Cartão de crédito ou débito/ }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/billing/pay', { plan: 'single_month' }));
    expect(assign).toHaveBeenCalledWith('https://asaas/i/2');
  });

  it('without a session: goes to the sign-in, not to the suspended notice', async () => {
    getMock.mockResolvedValue({ success: false, message: 'Sessão inválida.' });
    renderPage();

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith({ to: '/auth' }));
  });

  it('paid before: no trial; a member who is not admin only reads the notice', async () => {
    getMock.mockResolvedValue({ success: true, data: { firstPayment: false, trialAvailable: false, canPay: false } });
    renderPage();

    expect(
      await screen.findByText('O acesso volta quando o administrador do escritório pagar a mensalidade.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pagar/ })).not.toBeInTheDocument();
    // Prices still show to the member: the monthly in its card and in the comparison price row.
    expect(screen.getAllByText(/^R\$\s60,00$/)).toHaveLength(2);
    // Without the trial card, the monthly lists the trial features itself.
    expect(screen.queryByText(/Tudo do Teste/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Vistoria em campo/).length).toBeGreaterThan(0);
    expect(screen.queryByText('O teste renova sozinho?')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });
});
