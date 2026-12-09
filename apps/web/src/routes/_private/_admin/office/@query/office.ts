import type {
  DocumentTextStyle,
  ServiceOrderSettings,
  UpdateOffice,
  UpdateOfficeName,
  UpdateRevenueGoal,
} from '@fielddesk/contracts';
import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { del, get, put, sendFile } from '@/lib/api/client.api.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { sessionKeys } from '@/query/session.js';
import { transactionKeys } from '@/query/transaction.js';

// Mirrors OfficeView of apps/api/src/modules/identity/office.schema.ts.
export type OfficeView = {
  name: string;
  header: string;
  footer: string;
  headerStyle: DocumentTextStyle;
  footerStyle: DocumentTextStyle;
  city: string;
  logo?: string;
  storageBytes: number;
  storageQuotaBytes: number;
  dataExports: { userName?: string; at: string }[];
  // Revenue goals by year, newest first (MRA-01, AD-259), and the current year.
  revenueGoals: { year: number; amountCents: number }[];
  currentYear: number;
};

export const officeKeys = { detail: ['office'] as const };

export const officeQuery = queryOptions({
  queryKey: officeKeys.detail,
  queryFn: async (): Promise<OfficeView> => {
    const res = await get<OfficeView>('/tenant/office');
    if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
    return res.data;
  },
});

const setOffice = (queryClient: QueryClient) => (data: OfficeView) => queryClient.setQueryData(officeKeys.detail, data);

export const updateOfficeMutation = (
  queryClient: QueryClient,
): UseMutationOptions<OfficeView, Error, UpdateOffice> => ({
  mutationFn: async (data) => {
    const res = await put<OfficeView>('/tenant/office', data);
    if (!res.success || !res.data) throw new Error(res.message ?? t('save_error'));
    return res.data;
  },
  onSuccess: setOffice(queryClient),
});

// The name also lives in the session (menu), so the session is read again.
export const renameOfficeMutation = (
  queryClient: QueryClient,
): UseMutationOptions<OfficeView, Error, UpdateOfficeName> => ({
  mutationFn: async (data) => {
    const res = await put<OfficeView>('/tenant/office/name', data);
    if (!res.success || !res.data) throw new Error(res.message ?? t('save_error'));
    return res.data;
  },
  onSuccess: (data) => {
    setOffice(queryClient)(data);
    void queryClient.invalidateQueries({ queryKey: sessionKeys.all });
  },
});

// Revenue goal of a year (MRA-01, AD-259); 0 removes that year's goal. The Dashboard reads it with the realized.
export const updateRevenueGoalMutation = (
  queryClient: QueryClient,
): UseMutationOptions<OfficeView, Error, UpdateRevenueGoal> => ({
  mutationFn: async (data) => {
    const res = await put<OfficeView>('/tenant/office/revenue-goal', data);
    if (!res.success || !res.data) throw new Error(res.message ?? t('save_error'));
    return res.data;
  },
  onSuccess: (data) => {
    setOffice(queryClient)(data);
    void queryClient.invalidateQueries({ queryKey: transactionKeys.all });
  },
});

// `png` already shrunk in the browser (AD-120); `null` removes the logo.
export const setLogoMutation = (queryClient: QueryClient): UseMutationOptions<OfficeView, Error, Blob | null> => ({
  mutationFn: async (png) => {
    const res = png
      ? await sendFile<OfficeView>('/tenant/office/logo', png, 'image/png')
      : await del<OfficeView>('/tenant/office/logo');
    if (!res.success || !res.data) throw new Error(res.message ?? t('action_error'));
    return res.data;
  },
  onSuccess: setOffice(queryClient),
});

// Template of the schedule notice to the parties (AD-131); the API returns the default when there is none.
export type ScheduleNotice = { subject: string; body: string };
export const scheduleNoticeKeys = { detail: ['office', 'schedule-notice'] as const };

export const scheduleNoticeQuery = queryOptions({
  queryKey: scheduleNoticeKeys.detail,
  queryFn: async (): Promise<ScheduleNotice> => {
    const res = await get<ScheduleNotice>('/tenant/office/schedule-notice');
    if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
    return res.data;
  },
});

export const updateScheduleNoticeMutation = (
  queryClient: QueryClient,
): UseMutationOptions<ScheduleNotice, Error, ScheduleNotice> => ({
  mutationFn: async (data) => {
    const res = await put<ScheduleNotice>('/tenant/office/schedule-notice', data);
    if (!res.success || !res.data) throw new Error(res.message ?? t('save_error'));
    return res.data;
  },
  onSuccess: (data) => queryClient.setQueryData(scheduleNoticeKeys.detail, data),
});

// Service order sequence of the office (NLA-01); `null` while the office has none.
export const serviceOrderKeys = { detail: ['office', 'service-order'] as const };

export const serviceOrderQuery = queryOptions({
  queryKey: serviceOrderKeys.detail,
  queryFn: async (): Promise<ServiceOrderSettings | null> => {
    const res = await get<ServiceOrderSettings | null>('/expert-cases/service-order');
    if (!res.success) throw new Error(res.message ?? t('load_error'));
    return res.data ?? null;
  },
});

export const setServiceOrderMutation = (
  queryClient: QueryClient,
): UseMutationOptions<ServiceOrderSettings, Error, ServiceOrderSettings> => ({
  mutationFn: async (data) => {
    const res = await put<ServiceOrderSettings>('/expert-cases/service-order', data);
    if (!res.success || !res.data) throw new Error(res.message ?? t('save_error'));
    return res.data;
  },
  onSuccess: (data) => queryClient.setQueryData(serviceOrderKeys.detail, data),
});
