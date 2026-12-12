import type { CalendarLinkCode, CalendarLinkState, CalendarLinkStatus } from '@fielddesk/contracts';
import { CALENDAR_EVENT_KINDS, calendarLinkCodeSchema, idSchema } from '@fielddesk/contracts';
import type { EncryptedSecret } from '@fielddesk/db';
import type { GoogleCalendarClient } from '@fielddesk/google-calendar';
import { z } from 'zod';

export type { CalendarLinkCode, CalendarLinkState };
export { calendarLinkCodeSchema };

// "Abrir no Google Agenda" of an appointment or a deadline (GAG-05).
export const calendarEventUrlQuerySchema = z.object({ kind: z.enum(CALENDAR_EVENT_KINDS), id: idSchema }).strict();
export type CalendarEventUrlQuery = z.infer<typeof calendarEventUrlQuerySchema>;

// Google client + key that encrypts the credential: present only when the server has both (GAG-01).
export type CalendarLinkProvider = { client: GoogleCalendarClient; encKey: string };

// Never carries the credential, the calendarId nor the `sent` map.
export type CalendarLinkRecord = {
  id: string;
  googleSub: string;
  googleEmail: string;
  status: CalendarLinkStatus;
  lastSyncAt?: Date;
  pendingSince?: Date;
};

export type CalendarLinkWrite = {
  googleSub: string;
  googleEmail: string;
  refreshToken: EncryptedSecret;
  pendingSince: Date;
};
