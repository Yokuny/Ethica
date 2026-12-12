import type {
  AppointmentReason,
  AppointmentStatus,
  AppointmentType,
  CreateAppointment,
  UpdateAppointment,
} from '@fielddesk/contracts';
import {
  APPOINTMENT_TYPES,
  calendarDateSchema,
  createAppointmentSchema,
  idSchema,
  updateAppointmentSchema,
} from '@fielddesk/contracts';
import type { AppointmentOrigin } from '@fielddesk/db';
import type { MailProvider } from '@fielddesk/mail';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { FileStorage } from '../../providers/file-storage.js';
import type { Geocoder } from '../../providers/geocoder.js';
import type { CalendarLinkProvider } from './calendar-link.schema.js';

export type { CreateAppointment, UpdateAppointment };
export { createAppointmentSchema, updateAppointmentSchema };

export const MAX_RANGE_DAYS = 62;

export const appointmentIdParamSchema = z.object({ id: idSchema }).strict();

// Starting point of the route typed by the person (ROT-01): an address or "lat, long".
export const geocodeAddressSchema = z.object({ address: z.string().trim().min(3).max(200) }).strict();
export type GeocodeAddress = z.infer<typeof geocodeAddressSchema>;

// [from, to) range in calendar dates of the display time zone; the agenda month
// view asks for at most 6 weeks.
export const listAppointmentsQuerySchema = z
  .object({
    from: calendarDateSchema,
    to: calendarDateSchema,
    type: z.enum(APPOINTMENT_TYPES).optional(),
    caseId: idSchema.optional(),
  })
  .strict()
  .refine((query) => query.from < query.to, { message: 'from precisa ser antes de to', path: ['to'] })
  .refine((query) => Date.parse(query.to) - Date.parse(query.from) <= MAX_RANGE_DAYS * 86_400_000, {
    message: `intervalo máximo de ${MAX_RANGE_DAYS} dias`,
    path: ['to'],
  });
export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;

export const upcomingAppointmentsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(20).default(5),
    caseId: idSchema.optional(),
  })
  .strict();
export type UpcomingAppointmentsQuery = z.infer<typeof upcomingAppointmentsQuerySchema>;

export type AgendaRouterDeps = {
  validToken: RequestHandler;
  storage?: FileStorage;
  mail: MailProvider;
  geocoder: Geocoder;
  // Without the Google client or the cipher key: the link answers `available: false`.
  calendarLink?: CalendarLinkProvider;
};

export type AppointmentRecord = {
  id: string;
  type: AppointmentType;
  title: string;
  start: Date;
  end: Date;
  location?: string;
  caseId?: string;
  // Enriched by the service with the process number; missing if the case no longer exists.
  caseNumber?: string;
  status: AppointmentStatus;
  origin: AppointmentOrigin;
  notes?: string;
  reason?: AppointmentReason;
  // Only when the geocoding is of the current address (AD-131).
  coordinates?: { lat: number; lng: number };
  notices: ScheduleNoticeRecord[];
  createdAt: Date;
  updatedAt: Date;
};

export type ScheduleNoticeRecord = { userId: string; at: Date; recipients: string[] };

export type AppointmentWrite = {
  type?: AppointmentType;
  title?: string;
  start?: Date;
  end?: Date;
  location?: string;
  caseId?: string;
  status?: AppointmentStatus;
  origin?: AppointmentOrigin;
  notes?: string;
  // `null` clears it: the appointment is no longer canceled.
  reason?: AppointmentReason | null;
};
