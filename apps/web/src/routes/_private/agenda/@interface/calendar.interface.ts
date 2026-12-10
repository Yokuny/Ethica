import { APPOINTMENT_TYPES, CALENDAR_ENTRY_TYPES } from '@fielddesk/contracts';
import { z } from 'zod';
import type { AppointmentRecord } from '@/query/appointment.js';
import type { CalendarEntryRecord } from '@/query/calendar-entry.js';
import { CALENDAR_VIEWS } from '../@consts/calendar.js';

export type CalendarView = (typeof CALENDAR_VIEWS)[number];

// Which dialog is open — never more than one at a time.
export type PanelState =
  | { kind: 'create'; date?: string }
  | { kind: 'detail'; appointment: AppointmentRecord }
  | { kind: 'edit'; appointment: AppointmentRecord }
  | { kind: 'deadline'; entry: CalendarEntryRecord }
  | null;

// `view`/`date`/`type` are the only source of truth for what is rendered:
// every change goes through navigate() and redoes the server query.
// An invalid value (old or hand-typed link) falls back to the default instead of breaking the page.
export const calendarSearchSchema = z.object({
  view: z.enum(CALENDAR_VIEWS).optional().catch(undefined),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  // Appointment types and all-day entry types (AD-169) to show; absent = all of them.
  type: z
    .array(z.enum([...APPOINTMENT_TYPES, ...CALENDAR_ENTRY_TYPES]))
    .optional()
    .catch(undefined),
  // Shortcut from the case detail: opens the "new appointment" already linked.
  caseId: z.string().optional(),
  // Shortcut from the logistics (route planning, scheduled services): opens that appointment already in edit.
  appointmentId: z.string().optional(),
});
export type CalendarSearch = z.infer<typeof calendarSearchSchema>;
