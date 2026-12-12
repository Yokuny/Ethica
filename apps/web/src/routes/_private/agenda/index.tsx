import { Button } from '@fielddesk/ui/components/button';
import { DropdownMenuCheckboxItem, DropdownMenuGroup, DropdownMenuLabel } from '@fielddesk/ui/components/dropdown-menu';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@fielddesk/ui/components/select';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { APPOINTMENT_TYPE_ITEMS } from '@/components/appointment-labels.js';
import { calendarEntryTypeItems } from '@/components/calendar-entry-labels.js';
import {
  CalendarLinkActions,
  CalendarLinkDisconnected,
  CalendarUnlinkDialog,
} from '@/components/calendar-link-actions.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { PeriodNav } from '@/components/period-nav.js';
import { addDaysToDisplayDate, formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { cn } from '@/lib/utils.js';
import { can, sessionQuery } from '@/query/session.js';
import { AppointmentDetail } from './@components/appointment-detail.js';
import { AppointmentForm } from './@components/appointment-form.js';
import { MonthView } from './@components/month-view.js';
import { NotificationEntryDialog } from './@components/notification-entry-dialog.js';
import { TimeGridView } from './@components/time-grid-view.js';
import { CALENDAR_VIEWS, TYPE_COLORS } from './@consts/calendar.js';
import { useAgendaPage } from './@hooks/use-agenda-page.js';
import { type CalendarSearch, calendarSearchSchema } from './@interface/calendar.interface.js';

// "15 domingo" big and "novembro 2026" smaller beside it.
const weekdayName = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' });
const monthYearName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const VIEW_ITEMS = CALENDAR_VIEWS.map((value) => ({ value, label: t(value) }));

export function AgendaIndexPage() {
  const {
    panel,
    setPanel,
    search,
    closePanel,
    isLoading,
    isError,
    refetch,
    items,
    entries,
    view,
    date,
    from,
    handleSelectItem,
    handleSelectEntry,
    handleViewChange,
    handleTypeToggle,
    handlePrevious,
    handleNext,
    handleToday,
    clearFilters,
  } = useAgendaPage();
  const session = useQuery(sessionQuery).data;
  const [isUnlinkingCalendar, setIsUnlinkingCalendar] = useState(false);
  // Appointment types and the all-day entry types; finance only for whoever sees finance (AD-137).
  const typeItems = [...APPOINTMENT_TYPE_ITEMS, ...calendarEntryTypeItems(Boolean(session && can(session, 'finance')))];
  const day = new Date(`${date}T12:00:00Z`);
  const entryProps = {
    entries,
    onSelectEntry: handleSelectEntry,
    onCreate: (day: string) => setPanel({ kind: 'create', date: day }),
    today: formatDisplayDate(new Date()),
  };

  return (
    <Card asPage>
      <CardHeader
        title={t('agenda')}
        description={t('inspections_hearings_and_deadlines_in_one_calendar')}
        menu={
          // The type filter, several at once; its dots are the color legend. Below it, the Google Calendar (GAG-01).
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t('type')}</DropdownMenuLabel>
              <DropdownMenuCheckboxItem checked={!search.type} onCheckedChange={clearFilters}>
                {t('all_types')}
              </DropdownMenuCheckboxItem>
              {typeItems.map((item) => (
                <DropdownMenuCheckboxItem
                  key={item.value}
                  checked={Boolean(search.type?.includes(item.value))}
                  onCheckedChange={(checked) => handleTypeToggle(item.value, checked)}
                >
                  <span className={cn('size-2 rounded-full', TYPE_COLORS[item.value].dot)} />
                  {item.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
            <CalendarLinkActions variant="menu" onUnlink={() => setIsUnlinkingCalendar(true)} />
          </>
        }
      >
        {/* The new commitment, the page's primary action. */}
        <CardAction>
          <Button type="button" onClick={() => setPanel({ kind: 'create', date })}>
            {t('new_commitment')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <CalendarLinkDisconnected />
        {/* The day shown, big, and on its right the view (day/week/month) and the period navigation. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <ItemTitle className="text-2xl text-impact">
              {Number(date.slice(-2))} {weekdayName.format(day)}
            </ItemTitle>
            <ItemDescription className="line-clamp-none text-base">{monthYearName.format(day)}</ItemDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select items={VIEW_ITEMS} value={view} onValueChange={(next) => next && handleViewChange(next)}>
              <SelectTrigger size="compact" aria-label={t('view')} className="w-28">
                <SelectValue placeholder={t('view')} />
              </SelectTrigger>
              <SelectContent>
                {VIEW_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <PeriodNav
              label={t('today')}
              previousLabel={t('previous')}
              nextLabel={t('next')}
              onPrevious={handlePrevious}
              onToday={handleToday}
              onNext={handleNext}
            />
          </div>
        </div>
        {isLoading ? (
          <DefaultLoading />
        ) : isError ? (
          <DefaultEmptyData title={t('load_error')} action={<Button onClick={refetch}>{t('try_again')}</Button>} />
        ) : !items.length && !entries.length && search.type ? (
          <DefaultEmptyData
            title={t('nothing_scheduled_in_period')}
            action={<Button onClick={clearFilters}>{t('clear_filters')}</Button>}
          />
        ) : view === 'month' ? (
          <MonthView month={date} items={items} onSelect={handleSelectItem} {...entryProps} />
        ) : (
          <TimeGridView
            days={view === 'day' ? [date] : Array.from({ length: 7 }, (_, index) => addDaysToDisplayDate(from, index))}
            items={items}
            onSelect={handleSelectItem}
            {...entryProps}
          />
        )}
      </CardContent>
      {panel?.kind === 'create' && <AppointmentForm date={panel.date} caseId={search.caseId} onClose={closePanel} />}
      {panel?.kind === 'edit' && <AppointmentForm appointment={panel.appointment} onClose={closePanel} />}
      {panel?.kind === 'detail' && (
        <AppointmentDetail
          appointment={panel.appointment}
          onEdit={() => setPanel({ kind: 'edit', appointment: panel.appointment })}
          onClose={closePanel}
        />
      )}
      {panel?.kind === 'deadline' && <NotificationEntryDialog entry={panel.entry} onClose={closePanel} />}
      {isUnlinkingCalendar && <CalendarUnlinkDialog onClose={() => setIsUnlinkingCalendar(false)} />}
    </Card>
  );
}

export const Route = createFileRoute('/_private/agenda/')({
  component: AgendaIndexPage,
  staticData: { title: t('agenda') },
  validateSearch: (search: Record<string, unknown>): CalendarSearch => calendarSearchSchema.parse(search),
});
