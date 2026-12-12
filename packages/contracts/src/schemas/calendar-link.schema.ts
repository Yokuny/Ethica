import { z } from 'zod';

// Link of a person to their Google Calendar (GAG-01, AD-373): `disconnected` when Google took the permission back or
// the calendar was deleted there; `unlinking` while the worker removes the calendar (the screen shows it as no link).
export const CALENDAR_LINK_STATUS = ['active', 'disconnected', 'unlinking'] as const;
export type CalendarLinkStatus = (typeof CALENDAR_LINK_STATUS)[number];
export const calendarLinkStatusSchema = z.enum(CALENDAR_LINK_STATUS);

// GET /agenda/calendar-link: `available` is false when the server has no Google client configured.
export const calendarLinkStateSchema = z
  .object({
    available: z.boolean(),
    link: z
      .object({
        googleEmail: z.string(),
        status: calendarLinkStatusSchema,
        lastSyncAt: z.string().optional(),
        pending: z.boolean(),
      })
      .optional(),
  })
  .strict();
export type CalendarLinkState = z.infer<typeof calendarLinkStateSchema>;

// Return of the Google consent screen: the code is exchanged once; the state ties it to the session that asked.
export const calendarLinkCodeSchema = z
  .object({
    code: z.string().trim().min(1).max(2048),
    state: z.string().trim().min(1).max(4096),
  })
  .strict();
export type CalendarLinkCode = z.infer<typeof calendarLinkCodeSchema>;

// The id of the event in Google is chosen by us: only `a`–`v` and `0`–`9`. The prefix and the hex of the ObjectId
// fit that alphabet, so the id comes from the item itself, with no id map.
export const CALENDAR_EVENT_KINDS = ['appointment', 'deadline'] as const;
export type CalendarEventKind = (typeof CALENDAR_EVENT_KINDS)[number];
export const calendarEventId = (kind: CalendarEventKind, id: string): string => `${kind}${id}`;
