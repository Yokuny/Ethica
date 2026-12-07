// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { SPECIALTIES } from '@fielddesk/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { districtCitiesQuery, municipalitiesQuery, type ProspectAreaRecord } from '@/query/prospecting.js';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));
vi.mock('@/lib/api/client.api.js', () => ({ ...api }));

import { AreaForm } from './area-form.js';

const SAO_PAULO = 3550308;
const GUARULHOS = 3518800;
const CAMPINAS = 3509502;

const renderForm = (area?: ProspectAreaRecord) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(municipalitiesQuery('SP').queryKey, [
    { ibgeCode: 3500105, name: 'Adamantina' },
    { ibgeCode: SAO_PAULO, name: 'São Paulo' },
  ]);
  queryClient.setQueryData(districtCitiesQuery('SP').queryKey, [
    { ibgeCode: CAMPINAS, name: 'Campinas' },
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

const base = { id: 'a1', state: 'SP' as const, divisions: 0, courts: ['TRT15', 'TJSP'] };

describe('AreaForm', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('começa como raio de 200 km sem especialidade marcada; marca e desmarca todas', () => {
    renderForm();
    expect(screen.getByRole('spinbutton')).toHaveValue(200);
    const boxes = () => screen.getAllByRole('checkbox');
    expect(boxes()).toHaveLength(SPECIALTIES.length);
    for (const box of boxes()) expect(box).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar todas' }));
    for (const box of boxes()) expect(box).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }));
    for (const box of boxes()) expect(box).toHaveAttribute('aria-checked', 'false');
  });

  it('envia a cidade escolhida pelo código do IBGE, o raio e as especialidades', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    const { onClose } = renderForm({
      ...base,
      kind: 'radius',
      ibgeCode: 3500105,
      city: 'Adamantina',
      radiusKm: 50,
      specialties: ['medical', 'accounting'],
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Cidade' }), { target: { value: 'sao paulo' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Médica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/prospecting/areas/a1', {
        kind: 'radius',
        ibgeCode: SAO_PAULO,
        radiusKm: 50,
        specialties: ['accounting'],
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('troca o raio pelo estado inteiro e envia só o estado e as especialidades', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ success: true, data: {} });
    renderForm();
    await user.click(screen.getByRole('combobox', { name: 'Tipo' }));
    await user.click(await screen.findByRole('option', { name: 'Estado inteiro' }));
    await user.click(screen.getByRole('combobox', { name: 'UF' }));
    await user.click(await screen.findByRole('option', { name: 'MG' }));
    await user.click(screen.getByRole('button', { name: 'Selecionar todas' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/prospecting/areas', {
        kind: 'state',
        state: 'MG',
        specialties: [...SPECIALTIES],
      }),
    );
  });

  it('nas cidades com comarca mantém a cidade salva, filtra pelo nome e envia os códigos marcados', async () => {
    api.put.mockResolvedValue({ success: true, data: {} });
    renderForm({
      ...base,
      kind: 'cities',
      cities: [{ ibgeCode: GUARULHOS, name: 'Guarulhos' }],
      specialties: ['medical'],
    });
    expect(screen.getByRole('checkbox', { name: 'Guarulhos' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar…' }), { target: { value: 'camp' } });
    expect(screen.queryByRole('checkbox', { name: 'Guarulhos' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Campinas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/prospecting/areas/a1', {
        kind: 'cities',
        state: 'SP',
        ibgeCodes: [GUARULHOS, CAMPINAS],
        specialties: ['medical'],
      }),
    );
  });

  it('sem nenhuma especialidade marcada não salva', async () => {
    renderForm({ ...base, kind: 'state', specialties: ['medical'] });
    fireEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('marque ao menos uma especialidade')).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });
});
