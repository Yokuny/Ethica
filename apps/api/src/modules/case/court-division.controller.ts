import { respObj } from '@fielddesk/contracts';
import type { Request, Response } from 'express';
import type { ListCourtDivisionsQuery } from './court-division.schema.js';
import * as courtDivisionService from './court-division.service.js';

const tenantOf = (req: Request): string => req.tenantUser.tenant as string;
const id = (req: Request): string => req.params.id as string;

export const listCourtDivisions = async (req: Request, res: Response): Promise<void> => {
  const query = req.query as unknown as ListCourtDivisionsQuery;
  res.json(respObj({ data: await courtDivisionService.listCourtDivisions(tenantOf(req), query) }));
};

export const listCities = async (req: Request, res: Response): Promise<void> => {
  const states = req.query.state as unknown as string[];
  res.json(respObj({ data: await courtDivisionService.listCities(states) }));
};

export const getCourtDivision = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await courtDivisionService.getCourtDivision(tenantOf(req), id(req)) }));
};

export const createCourtDivision = async (req: Request, res: Response): Promise<void> => {
  const data = await courtDivisionService.createCourtDivision(req.body);
  res.status(201).json(respObj({ data, message: 'created_successfully' }));
};

export const suggestCourtDivision = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await courtDivisionService.suggestCourtDivision(tenantOf(req), id(req), req.body) }));
};

export const listSuggestions = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await courtDivisionService.listSuggestions(tenantOf(req), id(req)) }));
};

export const voteSuggestion = async (req: Request, res: Response): Promise<void> => {
  const suggestionId = req.params.suggestionId as string;
  const data = await courtDivisionService.voteSuggestion(tenantOf(req), id(req), suggestionId, req.body.correct);
  res.json(respObj({ data }));
};

export const saveNote = async (req: Request, res: Response): Promise<void> => {
  await courtDivisionService.saveNote(tenantOf(req), id(req), req.body.text);
  res.status(204).end();
};

export const importCsv = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await courtDivisionService.importCsv(tenantOf(req), req.body as string) }));
};
