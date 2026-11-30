import type { BrazilianState, ProspectAreaInput, Specialty } from '@ethica/contracts';
import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { del, get, post, put } from '../lib/api/client.api.js';
import { t } from '../lib/helpers/translate.helper.js';

// Mirrors ProspectAreaRecord of apps/api/src/modules/prospecting/prospecting.schema.ts.
export type ProspectAreaRecord = {
  id: string;
  ibgeCode: number;
  state: BrazilianState;
  city: string;
  radiusKm: number;
  specialties: Specialty[];
  divisions: number;
  courts: string[];
};

// An organ whose city the reading could not tell; its city is in one of `states` (those of the court).
export type PendingOrganRecord = { court: string; orgId: number; orgName: string; states: BrazilianState[] };

export type ProspectAreasResult = { areas: ProspectAreaRecord[]; pendingOrgans: PendingOrganRecord[] };

export type MunicipalityOption = { ibgeCode: number; name: string };

export const prospectingKeys = {
  all: ['prospecting'] as const,
  areas: () => [...prospectingKeys.all, 'areas'] as const,
  municipalities: (state: BrazilianState) => [...prospectingKeys.all, 'municipalities', state] as const,
};

const unwrap = <T>(res: { success: boolean; data?: T; message?: string }, fallback: string): T => {
  if (!res.success || res.data === undefined) throw new Error(res.message ?? t(fallback));
  return res.data;
};

const ensure = (res: { success: boolean; message?: string }, fallback: string): void => {
  if (!res.success) throw new Error(res.message ?? t(fallback));
};

// The signed-in person's areas and the organs of their courts still without a city.
export const prospectAreasQuery = queryOptions({
  queryKey: prospectingKeys.areas(),
  queryFn: async () => unwrap(await get<ProspectAreasResult>('/prospecting/areas'), 'load_error'),
});

export const municipalitiesQuery = (state: BrazilianState) =>
  queryOptions({
    queryKey: prospectingKeys.municipalities(state),
    queryFn: async () =>
      unwrap(await get<MunicipalityOption[]>(`/prospecting/municipalities?state=${state}`), 'load_error'),
    staleTime: Number.POSITIVE_INFINITY,
  });

const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: prospectingKeys.areas() });

export const saveProspectAreaMutation = (
  queryClient: QueryClient,
): UseMutationOptions<ProspectAreaRecord, Error, { id?: string; data: ProspectAreaInput }> => ({
  mutationFn: async ({ id, data }) =>
    id
      ? unwrap(await put<ProspectAreaRecord>(`/prospecting/areas/${id}`, data), 'save_error')
      : unwrap(await post<ProspectAreaRecord>('/prospecting/areas', data), 'create_error'),
  onSuccess: () => refresh(queryClient),
});

export const deleteProspectAreaMutation = (queryClient: QueryClient): UseMutationOptions<void, Error, string> => ({
  mutationFn: async (id) => ensure(await del<never>(`/prospecting/areas/${id}`), 'action_error'),
  onSuccess: () => refresh(queryClient),
});

// The person places an organ in a city (`organId` is the organ's `orgId`).
export const linkOrganMutation = (
  queryClient: QueryClient,
): UseMutationOptions<void, Error, { court: string; organId: number; ibgeCode: number }> => ({
  mutationFn: async (data) => ensure(await post<never>('/prospecting/organs', data), 'save_error'),
  onSuccess: () => refresh(queryClient),
});
