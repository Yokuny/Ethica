import type { AppointmentType, InspectionData, MediaType } from '@fielddesk/contracts';
import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { get, post } from '../lib/api/client.api.js';
import { t } from '../lib/helpers/translate.helper.js';
import { readPeriod, readRecord, savePeriod } from '../lib/offline/store.js';
import { type AppointmentRecord, appointmentKeys } from './appointment.js';

// Mirrors the records of apps/api/src/modules/agenda/inspection.schema.ts.
export type MediaRecord = {
  id: string;
  type: MediaType;
  bytes: number;
  mime: string;
  caption?: string;
  createdAt: string;
};
export type InspectionRecord = {
  appointmentId: string;
  caseId?: string;
  version: number;
  data: InspectionData;
  media: MediaRecord[];
  updatedAt?: string;
};
export type FieldCase = { id: string; processNumber?: string; subject: string; plaintiff?: string; defendant?: string };
export type DayInspection = { appointment: AppointmentRecord; legalCase?: FieldCase; inspection: InspectionRecord };

export const inspectionKeys = {
  all: ['inspection'] as const,
  period: (key: string) => [...inspectionKeys.all, 'period', key] as const,
  detail: (appointmentId: string) => [...inspectionKeys.all, 'detail', appointmentId] as const,
  legalCase: (caseId: string) => [...inspectionKeys.all, 'legalCase', caseId] as const,
  // Media still only on the device: inside `all`, the sync reloads it too (AD-128).
  pending: (appointmentId: string) => [...inspectionKeys.all, 'pending', appointmentId] as const,
};

// Field route of a period (CAM-01, CPE-01): with a connection, keeps the copy on the device; without it, uses the
// copy (AD-128).
export const inspectionPeriodQuery = ({ from, to, type }: { from: string; to: string; type?: AppointmentType }) => {
  const key = [from, to, type ?? 'all'].join('_');
  return queryOptions({
    queryKey: inspectionKeys.period(key),
    queryFn: async (): Promise<{ items: DayInspection[]; ofDevice: boolean }> => {
      const params = new URLSearchParams({ from, to, ...(type ? { type } : {}) });
      const res = await get<DayInspection[]>(`/inspections/period?${params}`);
      if (res.success && res.data) {
        await savePeriod(key, res.data);
        return { items: res.data, ofDevice: false };
      }
      const kept = await readPeriod(key);
      if (kept) return { items: kept, ofDevice: true };
      throw new Error(res.message ?? t('load_error'));
    },
  });
};

export const inspectionQuery = (appointmentId: string) =>
  queryOptions({
    queryKey: inspectionKeys.detail(appointmentId),
    queryFn: async (): Promise<DayInspection> => {
      const res = await get<DayInspection>(`/inspections/${appointmentId}`);
      if (res.success && res.data) return res.data;
      const guardado = await readRecord(appointmentId);
      if (guardado) return guardado;
      throw new Error(res.message ?? t('load_error'));
    },
  });

export const caseInspectionsQuery = (caseId: string) =>
  queryOptions({
    queryKey: inspectionKeys.legalCase(caseId),
    queryFn: async (): Promise<DayInspection[]> => {
      const res = await get<DayInspection[]>(`/inspections/expert-case/${caseId}`);
      if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
      return res.data;
    },
  });

// Map (AD-131): address coordinates, geocoded once by the API.
export const geocodeMutation = (
  queryClient: QueryClient,
): UseMutationOptions<AppointmentRecord, Error, { id: string }> => ({
  mutationFn: async ({ id }) => {
    const res = await post<AppointmentRecord>(`/agenda/${id}/geocode`);
    if (!res.success || !res.data) throw new Error(res.message ?? t('action_error'));
    return res.data;
  },
  onSuccess: () => queryClient.invalidateQueries({ queryKey: inspectionKeys.all }),
});

// Starting point of the route typed by the person (ROT-01): null when the address is not found.
export const geocodeAddressMutation = (): UseMutationOptions<
  { lat: number; lng: number } | null,
  Error,
  { address: string }
> => ({
  mutationFn: async (body) => {
    const res = await post<{ lat: number; lng: number } | null>('/agenda/geocode', body);
    if (!res.success) throw new Error(res.message ?? t('action_error'));
    return res.data ?? null;
  },
});

export const sendNoticeMutation = (
  queryClient: QueryClient,
): UseMutationOptions<AppointmentRecord, Error, { id: string }> => ({
  mutationFn: async ({ id }) => {
    const res = await post<AppointmentRecord>(`/agenda/${id}/notice`);
    if (!res.success || !res.data) throw new Error(res.message ?? t('action_error'));
    return res.data;
  },
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: inspectionKeys.all });
    queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
  },
});
