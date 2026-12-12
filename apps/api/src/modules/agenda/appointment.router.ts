import { Router } from 'express';
import { can } from '../../middlewares/authorization.middleware.js';
import { calendarFeedRateLimit } from '../../middlewares/rate-limit.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as appointmentController from './appointment.controller.js';
import type { AgendaRouterDeps } from './appointment.schema.js';
import {
  appointmentIdParamSchema,
  createAppointmentSchema,
  geocodeAddressSchema,
  listAppointmentsQuerySchema,
  upcomingAppointmentsQuerySchema,
  updateAppointmentSchema,
} from './appointment.schema.js';
import { listCalendarEntriesQuerySchema } from './calendar-entry.schema.js';
import * as calendarLinkController from './calendar-link.controller.js';
import { calendarEventUrlQuerySchema, calendarLinkCodeSchema } from './calendar-link.schema.js';
import * as feedController from './feed.controller.js';
import { feedTokenParamSchema } from './feed.schema.js';

export const createAgendaRouter = (deps: AgendaRouterDeps): Router => {
  const router = Router();
  const guard = [deps.validToken, tenantAssignmentCheck];

  // iCal feed (PRZ-03): no session — the secret link token is the credential.
  router.get('/feed/:token.ics', calendarFeedRateLimit, validParams(feedTokenParamSchema), feedController.calendarFeed);
  // Google Calendar link of the person (GAG-01, AD-373): before `/:id`. Seeing the agenda is enough.
  router.get(
    '/calendar-link',
    ...guard,
    can('agenda', 'view'),
    calendarLinkController.getCalendarLink(deps.calendarLink),
  );
  router.post(
    '/calendar-link/authorization',
    ...guard,
    can('agenda', 'view'),
    calendarLinkController.calendarLinkAuthorization(deps.calendarLink),
  );
  router.post(
    '/calendar-link',
    ...guard,
    can('agenda', 'view'),
    validBody(calendarLinkCodeSchema),
    calendarLinkController.linkCalendar(deps.calendarLink),
  );
  router.delete(
    '/calendar-link',
    ...guard,
    can('agenda', 'view'),
    calendarLinkController.unlinkCalendar(deps.calendarLink),
  );
  router.get(
    '/calendar-link/event-url',
    ...guard,
    can('agenda', 'view'),
    validParsedQuery(calendarEventUrlQuerySchema),
    calendarLinkController.calendarEventUrl(deps.calendarLink),
  );
  router.post(
    '/',
    ...guard,
    can('agenda', 'create'),
    validBody(createAppointmentSchema),
    appointmentController.createAppointment,
  );
  router.get(
    '/entries',
    ...guard,
    can('agenda', 'view'),
    validParsedQuery(listCalendarEntriesQuerySchema),
    appointmentController.listCalendarEntries,
  );
  router.get(
    '/upcoming',
    ...guard,
    can('agenda', 'view'),
    validParsedQuery(upcomingAppointmentsQuerySchema),
    appointmentController.listUpcoming,
  );
  router.get(
    '/',
    ...guard,
    can('agenda', 'view'),
    validParsedQuery(listAppointmentsQuerySchema),
    appointmentController.listAppointments,
  );
  router.patch(
    '/:id',
    ...guard,
    can('agenda', 'update'),
    validParams(appointmentIdParamSchema),
    validBody(updateAppointmentSchema),
    appointmentController.updateAppointment(deps.storage),
  );
  router.delete(
    '/:id',
    ...guard,
    can('agenda', 'delete'),
    validParams(appointmentIdParamSchema),
    appointmentController.deleteAppointment(deps.storage),
  );
  // Starting point of the route planning typed by the person (ROT-01).
  router.post(
    '/geocode',
    ...guard,
    can('agenda', 'view'),
    validBody(geocodeAddressSchema),
    appointmentController.geocodeAddress(deps.geocoder),
  );
  // Field map and notice to the parties (AD-131).
  router.post(
    '/:id/geocode',
    ...guard,
    can('agenda', 'update'),
    validParams(appointmentIdParamSchema),
    appointmentController.geocode(deps.geocoder),
  );
  router.post(
    '/:id/notice',
    ...guard,
    can('agenda', 'update'),
    validParams(appointmentIdParamSchema),
    appointmentController.sendNotice(deps.mail),
  );

  return router;
};
