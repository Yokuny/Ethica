import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { type AppointmentRecord, appointmentsQuery } from '@/query/appointment.js';
import { type CalendarEntryRecord, calendarEntriesQuery } from '@/query/calendar-entry.js';
import { DEFAULT_VIEW } from '../@consts/calendar.js';
import type { CalendarSearch, CalendarView, PanelState } from '../@interface/calendar.interface.js';
import { rangeForView, shiftDate } from '../@utils/calendar-navigation.js';

export function useAgendaPage() {
  const search = useSearch({ strict: false }) as CalendarSearch;
  const navigate = useNavigate();
  const [chosen, setPanel] = useState<PanelState>(search.caseId ? { kind: 'create' } : null);

  const view = search.view ?? DEFAULT_VIEW;
  const date = search.date ?? formatDisplayDate(new Date());
  const { from, to } = rangeForView(view, date);
  // The period comes whole; the type filter (appointment and all-day entry types, AD-169) only picks what is shown.
  const query = useQuery(appointmentsQuery({ from, to }));
  const entriesQuery = useQuery(calendarEntriesQuery({ from, to }));
  const shown = (type: string) => !search.type || (search.type as string[]).includes(type);
  const items = (query.data ?? []).filter((item) => shown(item.type));
  const entries = (entriesQuery.data ?? []).filter((entry) => shown(entry.type));
  // The appointment linked from the logistics opens in edit as soon as the period loads.
  const linked = search.appointmentId ? items.find((item) => item.id === search.appointmentId) : undefined;
  const panel: PanelState = chosen ?? (linked ? { kind: 'edit', appointment: linked } : null);

  const updateSearch = (patch: (prev: CalendarSearch) => CalendarSearch) => {
    navigate({ to: '/agenda', search: patch, replace: true });
  };

  return {
    search,
    panel,
    setPanel,
    view,
    date,
    from,
    isLoading: query.isLoading || entriesQuery.isLoading,
    isError: query.isError || entriesQuery.isError,
    refetch: () => {
      if (query.isError) void query.refetch();
      if (entriesQuery.isError) void entriesQuery.refetch();
    },
    items,
    entries,
    handleViewChange: (nextView: CalendarView) => updateSearch((prev) => ({ ...prev, view: nextView })),
    handlePrevious: () => updateSearch((prev) => ({ ...prev, date: shiftDate(view, date, -1) })),
    handleNext: () => updateSearch((prev) => ({ ...prev, date: shiftDate(view, date, 1) })),
    handleToday: () => updateSearch((prev) => ({ ...prev, date: formatDisplayDate(new Date()) })),
    // Marks or unmarks one type; none marked is the same as all.
    handleTypeToggle: (value: NonNullable<CalendarSearch['type']>[number], checked: boolean) =>
      updateSearch((prev) => {
        const next = (prev.type ?? []).filter((type) => type !== value).concat(checked ? [value] : []);
        return { ...prev, type: next.length ? next : undefined };
      }),
    handleSelectItem: (appointment: AppointmentRecord) => setPanel({ kind: 'detail', appointment }),
    // A deadline opens the deadline; a finance entry opens the transactions of its case.
    handleSelectEntry: (entry: CalendarEntryRecord) =>
      entry.source === 'notification'
        ? setPanel({ kind: 'deadline', entry })
        : navigate({ to: '/finance', search: entry.caseId ? { caseId: entry.caseId } : {} }),
    closePanel: () => {
      setPanel(null);
      if (search.caseId || search.appointmentId) {
        updateSearch((prev) => ({ ...prev, caseId: undefined, appointmentId: undefined }));
      }
    },
    clearFilters: () => updateSearch((prev) => ({ ...prev, type: undefined })),
  };
}
