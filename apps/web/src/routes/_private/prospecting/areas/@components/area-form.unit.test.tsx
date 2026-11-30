// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { SPECIALTIES } from '@ethica/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { municipalitiesQuery, type ProspectAreaRecord } from '@/query/prospecting.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

import { AreaForm } from './area-form.js';

const SAO_PAULO = 3550308;

const renderForm = (area?: ProspectAreaRecord) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(municipalitiesQuery('SP').queryKey, [
    { ibgeCode: 3500105, name: 'Adamantina' },
    { ibgeCode: SAO_PAULO, name: 'São Paulo' },
  ]);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <AreaForm area={area} onClose={onClose} />
    </QueryClientProvider>,
  );
  return { onClose };
};

describe('AreaForm', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('começa com raio de 200 km e todas as especialidades marcadas', () => {
    renderForm();
    expect(screen.getByRole('spinbutton')).toHaveValue(200);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(SPECIALTIES.length);
    for (const box of boxes) expect(box).toHaveAttribute('aria-checked', 'true');
  });

  it('envia a cidade escolhida pelo código do IBGE, o raio e as especialidades', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    const { onClose } = renderForm({
      id: 'a1',
      ibgeCode: 3500105,
      state: 'SP',
      city: 'Adamantina',
      radiusKm: 50,
      specialties: [],
      divisions: 0,
      courts: ['TRT15', 'TJSP'],
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Cidade' }), { target: { value: 'sao paulo' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Médica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/prospecting/areas/a1', {
        ibgeCode: SAO_PAULO,
        radiusKm: 50,
        specialties: SPECIALTIES.filter((specialty) => specialty !== 'medical'),
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('sem nenhuma especialidade marcada não salva', () => {
    renderForm();
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
    expect(screen.getByText('Marque ao menos uma especialidade.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });
});
