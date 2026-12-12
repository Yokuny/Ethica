import { respObj } from '@fielddesk/contracts';
import type { Request, Response } from 'express';
import { extractToken } from '../../middlewares/authentication.middleware.js';
import type { CalendarEventUrlQuery, CalendarLinkProvider } from './calendar-link.schema.js';
import * as calendarLinkService from './calendar-link.service.js';

const tenantOf = (req: Request): string => req.tenantUser.tenant as string;
// validToken already required the token: it is the session that asks.
const sessionTokenOf = (req: Request): string => extractToken(req) as string;

export const getCalendarLink =
  (provider: CalendarLinkProvider | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    res.json(respObj({ data: await calendarLinkService.getState(provider, tenantOf(req), req.tenantUser.user) }));
  };

export const calendarLinkAuthorization =
  (provider: CalendarLinkProvider | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    res.json(respObj({ data: { url: calendarLinkService.authorizationUrl(provider, sessionTokenOf(req)) } }));
  };

export const linkCalendar =
  (provider: CalendarLinkProvider | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    const ctx = { tenantId: tenantOf(req), userId: req.tenantUser.user, sessionToken: sessionTokenOf(req) };
    res.json(respObj({ data: await calendarLinkService.link(provider, ctx, req.body) }));
  };

export const unlinkCalendar =
  (provider: CalendarLinkProvider | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    await calendarLinkService.unlink(provider, tenantOf(req), req.tenantUser.user);
    res.status(204).end();
  };

export const calendarEventUrl =
  (provider: CalendarLinkProvider | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as CalendarEventUrlQuery;
    res.json(
      respObj({ data: await calendarLinkService.eventUrl(provider, tenantOf(req), req.tenantUser.user, query) }),
    );
  };
