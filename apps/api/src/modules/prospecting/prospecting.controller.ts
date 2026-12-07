import { type BrazilianState, respObj } from '@fielddesk/contracts';
import type { NextFunction, Request, Response } from 'express';
import * as billingService from '../identity/billing.service.js';
import type { ListAssistanceQuery, ListExpertQuery } from './prospecting.schema.js';
import * as prospectingService from './prospecting.service.js';

const tenantOf = (req: Request): string => req.tenantUser.tenant as string;
const userOf = (req: Request): string => req.tenantUser.user as string;
const id = (req: Request): string => req.params.id as string;

// The complete package (AD-329): 403 `prospecting_required` without it.
export const requireProspecting = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  await billingService.ensureProspecting(tenantOf(req));
  next();
};

export const listAreas = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.listAreas(tenantOf(req), userOf(req)) }));
};

export const listMunicipalities = (req: Request, res: Response): void => {
  res.json(respObj({ data: prospectingService.listMunicipalities(req.query.state as BrazilianState) }));
};

export const listDistrictCities = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.listDistrictCities(req.query.state as BrazilianState) }));
};

export const createArea = async (req: Request, res: Response): Promise<void> => {
  const data = await prospectingService.createArea(tenantOf(req), userOf(req), req.body);
  res.status(201).json(respObj({ data, message: 'created_successfully' }));
};

export const updateArea = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.updateArea(tenantOf(req), userOf(req), id(req), req.body) }));
};

export const deleteArea = async (req: Request, res: Response): Promise<void> => {
  await prospectingService.deleteArea(tenantOf(req), userOf(req), id(req));
  res.status(204).end();
};

export const linkOrgan = async (req: Request, res: Response): Promise<void> => {
  await prospectingService.linkOrgan(tenantOf(req), userOf(req), req.body);
  res.status(204).end();
};

export const listAssistance = async (req: Request, res: Response): Promise<void> => {
  const query = req.query as unknown as ListAssistanceQuery;
  res.json(respObj({ data: await prospectingService.listAssistance(tenantOf(req), userOf(req), query) }));
};

export const listExpert = async (req: Request, res: Response): Promise<void> => {
  const query = req.query as unknown as ListExpertQuery;
  res.json(respObj({ data: await prospectingService.listExpert(tenantOf(req), userOf(req), query) }));
};

const processNumberOf = (req: Request): string => req.params.processNumber as string;

export const getProcess = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.getProcess(tenantOf(req), processNumberOf(req)) }));
};

export const updateLead = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.updateLead(tenantOf(req), processNumberOf(req), req.body) }));
};

export const discardLead = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.discardLead(tenantOf(req), processNumberOf(req)) }));
};

export const closeLead = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.closeLead(tenantOf(req), processNumberOf(req), req.body) }));
};

export const prefillLead = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await prospectingService.prefillLead(tenantOf(req), processNumberOf(req)) }));
};
