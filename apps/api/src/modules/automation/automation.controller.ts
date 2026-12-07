import { respObj } from '@fielddesk/contracts';
import type { NextFunction, Request, Response } from 'express';
import * as billingService from '../identity/billing.service.js';
import type { DatajudClient, ListTrackedCasesQuery } from './automation.schema.js';
import * as automationService from './automation.service.js';

const tenantOf = (req: Request): string => req.tenantUser.tenant as string;

// The module is checked before anything else (AD-276).
export const requireAutomation = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  await billingService.ensureAutomation(tenantOf(req));
  next();
};

export const getCaseCourtTimeline = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await automationService.getCaseCourtTimeline(tenantOf(req), req.params.id as string) }));
};

export const listTrackedCases = async (req: Request, res: Response): Promise<void> => {
  res.json(
    respObj({
      data: await automationService.listTrackedCases(tenantOf(req), req.query as unknown as ListTrackedCasesQuery),
    }),
  );
};

export const lookupCourtProcess =
  (datajud: DatajudClient | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    const { processNumber } = req.query as { processNumber: string };
    res.json(respObj({ data: await automationService.lookupCourtProcess(processNumber, datajud) }));
  };

export const automationDashboard = async (req: Request, res: Response): Promise<void> => {
  res.json(
    respObj({
      data: await automationService.automationDashboard(tenantOf(req), req.tenantUser.permissions ?? {}),
    }),
  );
};
