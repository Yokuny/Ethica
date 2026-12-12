import type { CalendarEventKind, CalendarLinkCode, CalendarLinkState } from '@fielddesk/contracts';
import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { del, get, post } from '../lib/api/client.api.js';
import { t } from '../lib/helpers/translate.helper.js';

// GAG-01: the signed-in person's link to the Google Calendar (routes of apps/api/src/modules/agenda/calendar-link.*).
export const calendarLinkKeys = {
  all: ['calendar-link'] as const,
  state: ['calendar-link', 'state'] as const,
  eventUrl: (kind: CalendarEventKind, id: string) => ['calendar-link', 'event-url', kind, id] as const,
};

// `available` false: the server has no Google client, nothing of Google shows up.
export const calendarLinkQuery = queryOptions({
  queryKey: calendarLinkKeys.state,
  queryFn: async (): Promise<CalendarLinkState> => {
    const res = await get<CalendarLinkState>('/agenda/calendar-link');
    if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
    return res.data;
  },
});

// The URL of the Google consent screen; the caller navigates to it.
export const requestCalendarLinkMutation: UseMutationOptions<string, Error, void> = {
  mutationFn: async () => {
    const res = await post<{ url: string }>('/agenda/calendar-link/authorization', {});
    if (!res.success || !res.data) throw new Error(res.message ?? t('action_error'));
    return res.data.url;
  },
};

// Return of the consent screen: the code is exchanged once (the page guards against a second call).
export const completeCalendarLinkMutation = (
  queryClient: QueryClient,
): UseMutationOptions<CalendarLinkState, Error, CalendarLinkCode> => ({
  mutationFn: async (data) => {
    const res = await post<CalendarLinkState>('/agenda/calendar-link', data);
    if (!res.success || !res.data) throw new Error(res.message ?? t('action_error'));
    return res.data;
  },
  onSuccess: (state) => queryClient.setQueryData(calendarLinkKeys.state, state),
});

export const unlinkCalendarMutation = (queryClient: QueryClient): UseMutationOptions<void, Error, void> => ({
  mutationFn: async () => {
    const res = await del('/agenda/calendar-link');
    if (!res.success) throw new Error(res.message ?? t('action_error'));
  },
  onSuccess: () => {
    queryClient.setQueryData<CalendarLinkState>(calendarLinkKeys.state, { available: true });
    queryClient.removeQueries({ queryKey: ['calendar-link', 'event-url'] });
  },
});

// The event of an appointment or deadline in Google, once it was sent (`url` absent until then).
export const calendarEventUrlQuery = (kind: CalendarEventKind, id: string) =>
  queryOptions({
    queryKey: calendarLinkKeys.eventUrl(kind, id),
    queryFn: async (): Promise<string | null> => {
      const search = new URLSearchParams({ kind, id });
      const res = await get<{ url?: string }>(`/agenda/calendar-link/event-url?${search.toString()}`);
      if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
      return res.data.url ?? null;
    },
  });
