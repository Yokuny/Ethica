// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { CalendarLinkState } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppointmentRecord } from '@/query/appointment.js';
import { calendarLinkKeys } from '@/query/calendar-link.js';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  };
});

const { AppointmentDetail } = await import('./appointment-detail.js');

const appointment: AppointmentRecord = {
  id: '665f1c2b9a1e4b0012345678',
  type: 'inspection',
  title: 'Vistoria na fábrica',
  start: '2026-12-15T13:00:00.000Z',
  end: '2026-12-15T14:00:00.000Z',
  status: 'scheduled',
  origin: 'manual',
};

const renderDetail = (google: CalendarLinkState, url?: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(calendarLinkKeys.state, google);
  queryClient.setQueryData(calendarLinkKeys.eventUrl('appointment', appointment.id), url ?? null);
  render(
    <QueryClientProvider client={queryClient}>
      <AppointmentDetail appointment={appointment} onEdit={vi.fn()} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
};

// GAG-05: the footer like the deadline dialog's, and "Abrir no Google Agenda" for whoever is linked.
describe('AppointmentDetail — rodapé', () => {
  afterEach(cleanup);

  it('agrupa as ações secundárias e deixa "Marcar como concluído" fora do grupo', () => {
    renderDetail({ available: false });
    const group = screen.getByRole('group');
    expect(within(group).getByRole('button', { name: 'Cancelar compromisso' })).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(within(group).queryByRole('button', { name: 'Marcar como concluído' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar como concluído' })).toBeInTheDocument();
    expect(screen.queryByText('Abrir no Google Agenda')).not.toBeInTheDocument();
  });

  it('vinculado e com o evento enviado: abre o evento do Google em aba nova', () => {
    renderDetail(
      { available: true, link: { googleEmail: 'perita@gmail.com', status: 'active', pending: false } },
      'https://calendar.example/event?eid=abc',
    );
    const open = within(screen.getByRole('group')).getByRole('button', { name: 'Abrir no Google Agenda' });
    expect(open).toHaveAttribute('href', 'https://calendar.example/event?eid=abc');
    expect(open).toHaveAttribute('target', '_blank');
  });

  it('vínculo desconectado: o botão não aparece', () => {
    renderDetail(
      { available: true, link: { googleEmail: 'perita@gmail.com', status: 'disconnected', pending: false } },
      'https://calendar.example/event?eid=abc',
    );
    expect(screen.queryByText('Abrir no Google Agenda')).not.toBeInTheDocument();
  });
});
