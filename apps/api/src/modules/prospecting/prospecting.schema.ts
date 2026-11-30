import type { BrazilianState, LeadStatus, ProspectAreaInput, ProspectStage, Specialty } from '@ethica/contracts';
import { BRAZILIAN_STATES, idSchema, LEAD_STATUSES, prospectAreaSchema } from '@ethica/contracts';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type { ProspectAreaInput };
export { prospectAreaSchema };

export type ProspectingRouterDeps = { validToken: RequestHandler };

export const prospectAreaIdParamSchema = z.object({ id: idSchema }).strict();

// The municipalities of a state, to choose the center of an area or the city of an organ.
export const municipalitiesQuerySchema = z.object({ state: z.enum(BRAZILIAN_STATES) }).strict();

export type MunicipalityOption = { ibgeCode: number; name: string };

// An organ of the publications placed by the person in a city (the reading could not tell it from the name).
// `organId` is the `orgId` of the publications (`orgId` is a forbidden input key, AD-010).
export const linkOrganSchema = z
  .object({
    court: z.string().trim().min(1).max(20),
    organId: z.number().int().positive(),
    ibgeCode: z.number().int(),
  })
  .strict();
export type LinkOrgan = z.infer<typeof linkOrganSchema>;

// What the repository saves: the input plus the IBGE municipality of the center.
export type ProspectAreaData = ProspectAreaInput & {
  state: BrazilianState;
  city: string;
  location: { lat: number; lng: number };
};

export type ProspectAreaDoc = ProspectAreaData & { id: string };

export type ProspectAreaRecord = {
  id: string;
  ibgeCode: number;
  state: BrazilianState;
  city: string;
  radiusKm: number;
  specialties: Specialty[];
  // Court divisions registered in the municipalities inside the radius.
  divisions: number;
  // Courts of the states the radius reaches.
  courts: string[];
};

export type PendingOrgan = { court: string; orgId: number; orgName: string };

// The organ as the screen shows it, with the states where its city can be (those of the court).
export type PendingOrganRecord = PendingOrgan & { states: BrazilianState[] };

export type ProspectAreasResult = { areas: ProspectAreaRecord[]; pendingOrgans: PendingOrganRecord[] };

// The "Para assistente técnico" list: processes with an open stage in the divisions of the areas.
export const listAssistanceQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    // `office`: the areas of everybody in the office (always so for who has no practice).
    scope: z.enum(['mine', 'office']).default('mine'),
    // Hides the processes whose specialty is still unknown ("a confirmar").
    hideUnconfirmed: z.enum(['true', 'false']).optional(),
    status: z.enum(LEAD_STATUSES).optional(),
  })
  .strict();
export type ListAssistanceQuery = z.infer<typeof listAssistanceQuerySchema>;

type Side = 'plaintiff' | 'defendant';

// What the repository filters by. `specialties` undefined = every specialty; an expert of the office named in the
// process with the same registration takes it out of the list.
export type AssistanceFilter = {
  divisionIds: string[];
  specialties?: Specialty[];
  hideUnconfirmed: boolean;
  status?: LeadStatus;
  today: string;
  impediments: { keys: string[]; registration: RegExp }[];
  page: number;
  limit: number;
};

export type AssistanceDoc = {
  processNumber: string;
  court: string;
  CourtDivision: string;
  className?: string;
  specialties: Specialty[];
  stages: { stage: ProspectStage; day: string; closesOn?: string; cancelled: boolean }[];
  parties: { name: string; side: Side }[];
  lawyers: { name: string; oab: string; state: string; side?: Side }[];
  experts: { name: string; registration?: string; reserve: boolean; keys: string[] }[];
  // The earliest deadline of an open stage.
  openUntil: string;
  lead?: { status: LeadStatus; User?: string; followUpOn?: string; specialty?: Specialty };
};

export type AssistanceItem = {
  processNumber: string;
  court: string;
  className?: string;
  division: { id: string; name: string; city: string; state: BrazilianState; distanceKm: number };
  // The open stage with the earliest deadline.
  stage: { stage: ProspectStage; day: string; closesOn: string };
  // The office's specialty of the lead, else the ones read; empty = "a confirmar".
  specialties: Specialty[];
  parties: { name: string; side: Side }[];
  // `workedWith`: services of the office with a lawyer of the same OAB.
  lawyers: { name: string; oab: string; state: string; side?: Side; workedWith: number }[];
  experts: { name: string; registration?: string; reserve: boolean }[];
  // An expert of the office is named with this name but the registration does not confirm it.
  impediment?: 'possible';
  lead?: { status: LeadStatus; user?: { id: string; name: string }; followUpOn?: string };
};

export type AssistanceResult = { items: AssistanceItem[]; total: number; needsArea?: true };
