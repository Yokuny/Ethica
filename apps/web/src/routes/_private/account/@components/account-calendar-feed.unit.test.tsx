// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { CalendarLinkState } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { accountKeys, calendarFeedUrl } from '@/query/account.js';
import { calendarLinkKeys } from '@/query/calendar-link.js';
import { AccountCalendarFeed } from './account-calendar-feed.js';

const renderFeed = (active: boolean, google: CalendarLinkState = { available: false }) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(accountKeys.calendarFeed, { active });
  queryClient.setQueryData(calendarLinkKeys.state, google);
  render(
    <QueryClientProvider client={queryClient}>
      <AccountCalendarFeed />
    </QueryClientProvider>,
  );
};

describe('AccountCalendarFeed (PRZ-03)', () => {
  afterEach(cleanup);

  it('sem link: oferece gerar e não mostra revogar', () => {
    renderFeed(false);
    expect(screen.getByText('Nenhum link gerado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar link' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revogar link' })).not.toBeInTheDocument();
  });

  it('com link ativo: não mostra o link de novo, oferece gerar novo e revogar', () => {
    renderFeed(true);
    expect(screen.getByRole('button', { name: 'Gerar novo link' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revogar link' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('a URL do feed é absoluta (o calendário externo busca de fora do navegador)', () => {
    expect(calendarFeedUrl('abc')).toMatch(/^https?:\/\/.+\/agenda\/feed\/abc\.ics$/);
  });
});

describe('AccountCalendarFeed com o Google Agenda (GAG-06)', () => {
  afterEach(cleanup);

  it('servidor sem o Google: a seção fica como era, só o link iCal', () => {
    renderFeed(false);
    expect(screen.queryByText('Google Agenda')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vincular Google Agenda' })).not.toBeInTheDocument();
  });

  it('sem vínculo: o Google primeiro, com vincular, e depois o link iCal para Outlook e Apple', () => {
    renderFeed(false, { available: true });
    const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);
    expect(headings).toEqual(['Google Agenda', 'Outlook e Apple Calendar']);
    expect(screen.getByRole('button', { name: 'Vincular Google Agenda' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar link' })).toBeInTheDocument();
  });

  it('vinculado: mostra a conta e o envio pendente; desvincular pede confirmação', async () => {
    renderFeed(false, {
      available: true,
      link: { googleEmail: 'perita@gmail.com', status: 'active', pending: true },
    });
    expect(screen.getByText('perita@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Envio pendente')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Desvincular Google Agenda' }));
    expect(await screen.findByText(/O calendário "Field Desk" some do seu Google Agenda/)).toBeInTheDocument();
  });

  it('desconectado: faixa de aviso com vincular de novo', () => {
    renderFeed(false, {
      available: true,
      link: { googleEmail: 'perita@gmail.com', status: 'disconnected', pending: false },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('O Google Agenda parou de receber a agenda');
    expect(screen.getByRole('button', { name: 'Vincular de novo' })).toBeInTheDocument();
  });
});
