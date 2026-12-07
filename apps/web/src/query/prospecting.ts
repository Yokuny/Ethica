import type {
  BrazilianState,
  CloseLead,
  CourtType,
  CreateCase,
  LeadStatus,
  ProspectAreaInput,
  ProspectStage,
  Side,
  Specialty,
  UpdateLead,
} from '@fielddesk/contracts';
import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { del, get, post, put } from '../lib/api/client.api.js';
import { t } from '../lib/helpers/translate.helper.js';

// Mirrors ProspectAreaRecord of apps/api/src/modules/prospecting/prospecting.schema.ts.
export type ProspectAreaRecord = {
  id: string;
  state: BrazilianState;
  specialties: Specialty[];
  divisions: number;
  courts: string[];
} & (
  | { kind: 'radius'; ibgeCode: number; city: string; radiusKm: number }
  | { kind: 'state' }
  | { kind: 'cities'; cities: MunicipalityOption[] }
);

// An organ whose city the reading could not tell; its city is in one of `states` (those of the court).
export type PendingOrganRecord = { court: string; orgId: number; orgName: string; states: BrazilianState[] };

export type ProspectAreasResult = { areas: ProspectAreaRecord[]; pendingOrgans: PendingOrganRecord[] };

export type MunicipalityOption = { ibgeCode: number; name: string };

// Mirrors AssistanceItem of apps/api/src/modules/prospecting/prospecting.schema.ts: a process with an open stage in
// the areas, with the office's lead (when someone already moved it in the funnel).
export type AssistanceItem = {
  processNumber: string;
  court: string;
  courtType: CourtType;
  className?: string;
  division: { id: string; name: string; city: string; state: BrazilianState; distanceKm?: number };
  stage: { stage: ProspectStage; day: string; closesOn: string };
  // Empty = "especialidade a confirmar".
  specialties: Specialty[];
  impediment?: 'possible';
  lead?: LeadView;
};

// The office's lead of a process, as the funnel form reads it.
export type LeadView = {
  status: LeadStatus;
  user?: { id: string; name: string };
  followUpOn?: string;
  notes?: string;
  proposalCents?: number;
  specialty?: Specialty;
  stage?: ProspectStage;
  client?: Side;
  caseId?: string;
};

// Mirrors ProcessDetail of apps/api/src/modules/prospecting/prospecting.schema.ts: the details page of a process.
// The division (organ not yet placed) and the open stage (every deadline passed) may be missing.
export type ProcessDetail = Omit<AssistanceItem, 'division' | 'stage'> & {
  orgName: string;
  division?: { id: string; name: string; city: string; state: BrazilianState };
  stage?: AssistanceItem['stage'];
  stages: { stage: ProspectStage; day: string; closesOn?: string; cancelled: boolean }[];
  // `workedWith`: services of the office with a party of the same name (AD-344) or a lawyer of the same OAB.
  parties: { name: string; side: Side; workedWith: number }[];
  lawyers: { name: string; oab: string; state: string; side?: Side; workedWith: number }[];
  experts: { name: string; registration?: string; reserve: boolean }[];
  publications: { id: string; day: string; link?: string; text: string; cancelled: boolean }[];
};

export type AssistanceResult = { items: AssistanceItem[]; total: number; needsArea?: true };

export type AssistanceParams = {
  page: number;
  limit: number;
  scope: 'mine' | 'office';
  hideUnconfirmed?: 'true';
  status?: LeadStatus;
};

// Mirrors ExpertItem of apps/api/src/modules/prospecting/prospecting.schema.ts: a publication naming people of the
// office as experts (`id` is the publication's).
export type ExpertItem = {
  id: string;
  processNumber: string;
  court: string;
  courtType: CourtType;
  className?: string;
  day: string;
  link?: string;
  orgName: string;
  division?: { id: string; name: string; city: string; state: BrazilianState };
  excerpt: string;
  matches: { userId: string; name: string; role: 'nominated' | 'reserve'; possibleHomonym: boolean }[];
  impediment: boolean;
};

export type ExpertResult = { items: ExpertItem[]; total: number; needsArea?: true };

export type ExpertParams = { page: number; limit: number; scope: 'mine' | 'office' };

export const prospectingKeys = {
  all: ['prospecting'] as const,
  areas: () => [...prospectingKeys.all, 'areas'] as const,
  assistance: (params: AssistanceParams) => [...prospectingKeys.all, 'assistance', params] as const,
  expert: (params: ExpertParams) => [...prospectingKeys.all, 'expert', params] as const,
  process: (processNumber: string) => [...prospectingKeys.all, 'process', processNumber] as const,
  prefill: (processNumber: string) => [...prospectingKeys.all, 'prefill', processNumber] as const,
  municipalities: (state: BrazilianState) => [...prospectingKeys.all, 'municipalities', state] as const,
  districtCities: (state: BrazilianState) => [...prospectingKeys.all, 'district-cities', state] as const,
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

// The cities of the state with a district in the shared base of divisions.
export const districtCitiesQuery = (state: BrazilianState) =>
  queryOptions({
    queryKey: prospectingKeys.districtCities(state),
    queryFn: async () =>
      unwrap(await get<MunicipalityOption[]>(`/prospecting/district-cities?state=${state}`), 'load_error'),
  });

// The lists depend on the areas and on the leads: any change refreshes the whole module.
const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: prospectingKeys.all });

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

// Processes with an open stage in the areas (`scope`: mine or the whole office).
export const assistanceQuery = (params: AssistanceParams) =>
  queryOptions({
    queryKey: prospectingKeys.assistance(params),
    queryFn: async () => {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) if (value !== undefined) search.set(key, String(value));
      return unwrap(await get<AssistanceResult>(`/prospecting/assistance?${search}`), 'load_error');
    },
  });

// Publications naming me (`mine`) or the office's experts (`office`) as nominated or in reserve.
export const expertQuery = ({ page, limit, scope }: ExpertParams) =>
  queryOptions({
    queryKey: prospectingKeys.expert({ page, limit, scope }),
    queryFn: async () =>
      unwrap(
        await get<ExpertResult>(
          `/prospecting/expert?${new URLSearchParams({ page: String(page), limit: String(limit), scope })}`,
        ),
        'load_error',
      ),
  });

const leadPath = (processNumber: string) => `/prospecting/leads/${encodeURIComponent(processNumber)}`;

// The details page of a process, with the office's lead.
export const processQuery = (processNumber: string) =>
  queryOptions({
    queryKey: prospectingKeys.process(processNumber),
    queryFn: async () => unwrap(await get<ProcessDetail>(leadPath(processNumber)), 'load_error'),
  });

// The service form filled with the process (Fechar).
export const leadPrefillQuery = (processNumber: string) =>
  queryOptions({
    queryKey: prospectingKeys.prefill(processNumber),
    queryFn: async () => unwrap(await get<CreateCase>(`${leadPath(processNumber)}/prefill`), 'load_error'),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const updateLeadMutation = (
  queryClient: QueryClient,
): UseMutationOptions<void, Error, { processNumber: string; data: UpdateLead }> => ({
  mutationFn: async ({ processNumber, data }) => ensure(await put<never>(leadPath(processNumber), data), 'save_error'),
  onSuccess: () => refresh(queryClient),
});

export const discardLeadMutation = (queryClient: QueryClient): UseMutationOptions<void, Error, string> => ({
  mutationFn: async (processNumber) => ensure(await post<never>(`${leadPath(processNumber)}/discard`), 'action_error'),
  onSuccess: () => refresh(queryClient),
});

export const closeLeadMutation = (
  queryClient: QueryClient,
): UseMutationOptions<void, Error, { processNumber: string; data: CloseLead }> => ({
  mutationFn: async ({ processNumber, data }) =>
    ensure(await post<never>(`${leadPath(processNumber)}/close`, data), 'action_error'),
  onSuccess: () => refresh(queryClient),
});
