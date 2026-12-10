import { CALENDAR_ENTRY_TYPES, caseLabel, FINANCE_ENTRY_TYPES } from '@fielddesk/contracts';
import * as caseService from '../case/case.service.js';
import * as calendarEntryRepository from './calendar-entry.repository.js';
import type { CalendarEntriesSync, CalendarEntryRecord, ListCalendarEntriesQuery } from './calendar-entry.schema.js';

const withCaseNumber = async (tenantId: string, items: CalendarEntryRecord[]): Promise<CalendarEntryRecord[]> => {
  const ids = [...new Set(items.flatMap((item) => (item.caseId ? [item.caseId] : [])))];
  const summaries = await caseService.findSummariesByIds(tenantId, ids);
  return items.map((item) => {
    const summary = item.caseId ? summaries.get(item.caseId) : undefined;
    return summary ? { ...item, caseNumber: caseLabel(summary) } : item;
  });
};

// Subscriber of `agenda:entries_synced` (AD-169).
export const syncOrigin = (sync: CalendarEntriesSync) => calendarEntryRepository.replaceOrigin(sync);

export const deleteNotificationsOfCase = (tenantId: string, caseId: string) =>
  calendarEntryRepository.deleteNotificationsOfCase(tenantId, caseId);

// The finance entries only for whoever sees finance (AD-137).
export const listEntries = async (
  tenantId: string,
  { from, to }: ListCalendarEntriesQuery,
  canSeeFinance: boolean,
): Promise<CalendarEntryRecord[]> => {
  const types = CALENDAR_ENTRY_TYPES.filter((item) => canSeeFinance || !FINANCE_ENTRY_TYPES.includes(item));
  return withCaseNumber(tenantId, await calendarEntryRepository.listInRange(tenantId, { from, to }, types));
};
