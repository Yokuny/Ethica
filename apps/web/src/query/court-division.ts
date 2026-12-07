import type {
  BrazilianState,
  CourtDivisionCsvColumn,
  CourtDivisionSuggestionField,
  CourtType,
  CreateCourtDivision,
  UpdateCourtDivision,
} from '@fielddesk/contracts';
import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { get, patch, post, put, sendFile } from '../lib/api/client.api.js';
import { t } from '../lib/helpers/translate.helper.js';

// Mirrors CourtDivisionRecord of apps/api/src/modules/case/court-division.schema.ts (AD-151).
export type CourtDivisionRecord = {
  id: string;
  courtType: CourtType;
  name: string;
  court?: string;
  state: BrazilianState;
  city: string;
  address?: string;
  phones?: string;
  email?: string;
  virtualDesk?: string;
  ibgeCode?: number;
  location?: { lat: number; lng: number };
  note?: string;
  createdAt: string;
  updatedAt: string;
};

// Mirrors CourtDivisionSuggestionRecord of apps/api/src/modules/case/court-division.schema.ts (AD-321).
export type CourtDivisionSuggestionRecord = {
  id: string;
  field: CourtDivisionSuggestionField;
  value: string;
  score: number;
  votes: number;
  myVote?: boolean;
};

export type CourtDivisionsQueryParams = { state?: BrazilianState[]; city?: string[]; courtType?: CourtType[] };

export type CourtDivisionImportResult = {
  created: number;
  skipped: { line: number; name: string }[];
  rejected: { line: number; column?: CourtDivisionCsvColumn; reason: string }[];
};

export const courtDivisionKeys = {
  all: ['courtDivision'] as const,
  lists: () => [...courtDivisionKeys.all, 'list'] as const,
  list: (params: CourtDivisionsQueryParams) => [...courtDivisionKeys.lists(), params] as const,
  detail: (id: string) => [...courtDivisionKeys.all, 'detail', id] as const,
  suggestions: (id: string) => [...courtDivisionKeys.all, 'suggestions', id] as const,
  cities: (states: BrazilianState[]) => [...courtDivisionKeys.all, 'cities', states] as const,
};

const unwrap = <T>(res: { success: boolean; data?: T; message?: string }, fallback: string): T => {
  if (!res.success || res.data === undefined) throw new Error(res.message ?? t(fallback));
  return res.data;
};

export const courtDivisionsQuery = (params: CourtDivisionsQueryParams = {}) =>
  queryOptions({
    queryKey: courtDivisionKeys.list(params),
    queryFn: async () => {
      // A list filter repeats the key (`state=SP&state=RJ`, FIL-03).
      const search = new URLSearchParams(
        Object.entries(params).flatMap(([key, values]) => (values ?? []).map((value) => [key, value])),
      ).toString();
      return unwrap(await get<CourtDivisionRecord[]>(`/court-divisions${search ? `?${search}` : ''}`), 'load_error');
    },
  });

// Cities registered in the chosen states.
export const courtDivisionCitiesQuery = (states: BrazilianState[]) =>
  queryOptions({
    queryKey: courtDivisionKeys.cities(states),
    queryFn: async () =>
      unwrap(
        await get<string[]>(`/court-divisions/cities?${new URLSearchParams(states.map((state) => ['state', state]))}`),
        'load_error',
      ),
  });

// The division page, with the office's note.
export const courtDivisionQuery = (id: string) =>
  queryOptions({
    queryKey: courtDivisionKeys.detail(id),
    queryFn: async () => unwrap(await get<CourtDivisionRecord>(`/court-divisions/${id}`), 'load_error'),
  });

export const courtDivisionSuggestionsQuery = (id: string) =>
  queryOptions({
    queryKey: courtDivisionKeys.suggestions(id),
    queryFn: async () =>
      unwrap(await get<CourtDivisionSuggestionRecord[]>(`/court-divisions/${id}/suggestions`), 'load_error'),
  });

const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: courtDivisionKeys.all });

export const createCourtDivisionMutation = (
  queryClient: QueryClient,
): UseMutationOptions<CourtDivisionRecord, Error, CreateCourtDivision> => ({
  mutationFn: async (data) => unwrap(await post<CourtDivisionRecord>('/court-divisions', data), 'create_error'),
  onSuccess: () => refresh(queryClient),
});

export const updateCourtDivisionMutation = (
  queryClient: QueryClient,
): UseMutationOptions<CourtDivisionRecord, Error, { id: string; data: UpdateCourtDivision }> => ({
  mutationFn: async ({ id, data }) =>
    unwrap(await patch<CourtDivisionRecord>(`/court-divisions/${id}`, data), 'save_error'),
  onSuccess: () => refresh(queryClient),
});

// The office's vote on a suggested value; the winner applies to the division (AD-321).
export const voteCourtDivisionSuggestionMutation = (
  queryClient: QueryClient,
): UseMutationOptions<CourtDivisionRecord, Error, { id: string; suggestionId: string; correct: boolean }> => ({
  mutationFn: async ({ id, suggestionId, correct }) =>
    unwrap(
      await put<CourtDivisionRecord>(`/court-divisions/${id}/suggestions/${suggestionId}/vote`, { correct }),
      'save_error',
    ),
  onSuccess: () => refresh(queryClient),
});

// The office's own note; empty text removes it.
export const saveCourtDivisionNoteMutation = (
  queryClient: QueryClient,
): UseMutationOptions<void, Error, { id: string; text: string }> => ({
  mutationFn: async ({ id, text }) => {
    const res = await put<never>(`/court-divisions/${id}/note`, { text });
    if (!res.success) throw new Error(res.message ?? t('save_error'));
  },
  onSuccess: () => refresh(queryClient),
});

export const importCourtDivisionsMutation = (
  queryClient: QueryClient,
): UseMutationOptions<CourtDivisionImportResult, Error, File> => ({
  mutationFn: async (file) =>
    unwrap(await sendFile<CourtDivisionImportResult>('/court-divisions/import', file, 'text/csv'), 'action_error'),
  onSuccess: () => refresh(queryClient),
});
