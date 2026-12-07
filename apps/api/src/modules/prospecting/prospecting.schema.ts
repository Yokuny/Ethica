import type {
  BrazilianState,
  CloseLead,
  CourtType,
  CreateCase,
  LeadStatus,
  ProspectAreaInput,
  ProspectStage,
  Side,
  Specialty,
  UpdateLead,
} from '@fielddesk/contracts';
import {
  BRAZILIAN_STATES,
  closeLeadSchema,
  idSchema,
  LEAD_STATUSES,
  processNumberSchema,
  prospectAreaSchema,
  updateLeadSchema,
} from '@fielddesk/contracts';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type { CloseLead, CreateCase, ProspectAreaInput, UpdateLead };
export { closeLeadSchema, prospectAreaSchema, updateLeadSchema };

export type ProspectingRouterDeps = { validToken: RequestHandler };

export const prospectAreaIdParamSchema = z.object({ id: idSchema }).strict();

// The municipalities of a state (to choose the center of an area or the city of an organ) or its cities with a district.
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

// What the repository saves, by kind: a radius keeps the IBGE municipality of its center; a list of cities, their
// IBGE codes; a whole state, nothing else.
export type ProspectAreaData = { state: BrazilianState; specialties: Specialty[] } & (
  | { kind: 'radius'; ibgeCode: number; city: string; location: { lat: number; lng: number }; radiusKm: number }
  | { kind: 'state' }
  | { kind: 'cities'; ibgeCodes: number[] }
);

export type ProspectAreaDoc = ProspectAreaData & { id: string };

export type ProspectAreaRecord = {
  id: string;
  state: BrazilianState;
  specialties: Specialty[];
  // Court divisions registered in the area.
  divisions: number;
  // Courts of the states the area reaches.
  courts: string[];
} & (
  | { kind: 'radius'; ibgeCode: number; city: string; radiusKm: number }
  | { kind: 'state' }
  | { kind: 'cities'; cities: MunicipalityOption[] }
);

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

// The experts read in a process, to tell whether one of the office is the court's expert.
export type NamedExpertsDoc = { processNumber: string; experts: { keys: string[]; registration?: string }[] };

// What the repository filters by. `specialties` undefined = every specialty; `excluded`: the processes where an
// expert of the office is named with the same registration.
export type AssistanceFilter = {
  divisionIds: string[];
  specialties?: Specialty[];
  hideUnconfirmed: boolean;
  status?: LeadStatus;
  today: string;
  excluded: string[];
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
  experts: { name: string; registration?: string; reserve: boolean; keys: string[] }[];
  // The earliest deadline of an open stage.
  openUntil: string;
  lead?: Pick<
    LeadDoc,
    'status' | 'User' | 'followUpOn' | 'notes' | 'proposalCents' | 'specialty' | 'stage' | 'client' | 'Case'
  >;
};

export type AssistanceItem = {
  processNumber: string;
  court: string;
  // By the court's acronym: the sides' labels and the service form.
  courtType: CourtType;
  className?: string;
  // `distanceKm` is missing when the division has no location and its municipality is unknown.
  division: { id: string; name: string; city: string; state: BrazilianState; distanceKm?: number };
  // The open stage with the earliest deadline.
  stage: { stage: ProspectStage; day: string; closesOn: string };
  // The office's specialty of the lead, else the ones read; empty = "a confirmar".
  specialties: Specialty[];
  // An expert of the office is named with this name but the registration does not confirm it.
  impediment?: 'possible';
  // The office's lead with what the funnel form edits.
  lead?: Pick<
    LeadRecord,
    'status' | 'followUpOn' | 'notes' | 'proposalCents' | 'specialty' | 'stage' | 'client' | 'caseId'
  > & { user?: { id: string; name: string } };
};

export type AssistanceResult = { items: AssistanceItem[]; total: number; needsArea?: true };

// The "Para perito" list: recent publications that name an expert of the office.
export const listExpertQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    // `office`: every expert of the office (always so for who has no practice).
    scope: z.enum(['mine', 'office']).default('mine'),
  })
  .strict();
export type ListExpertQuery = z.infer<typeof listExpertQuerySchema>;

// What the repository filters by: the courts of the areas, the name keys of the people and the first day.
export type ExpertFilter = { courts: string[]; keys: string[]; since: string; page: number; limit: number };

export type ExpertDoc = {
  id: string;
  processNumber: string;
  court: string;
  orgName: string;
  CourtDivision?: string;
  className?: string;
  day: string;
  text: string;
  link?: string;
  experts: { name: string; registration?: string; reserve: boolean; keys: string[] }[];
};

export type ExpertItem = {
  // The publication.
  id: string;
  processNumber: string;
  court: string;
  // By the court's acronym: the sides' labels and the service form.
  courtType: CourtType;
  className?: string;
  day: string;
  link?: string;
  // The organ as read; `division` when it is linked to a registered division.
  orgName: string;
  division?: { id: string; name: string; city: string; state: BrazilianState };
  // Up to 400 characters of the text around the first matched name.
  excerpt: string;
  // The office's people named: nominated or in the reserve; `possibleHomonym` when the registration does not confirm.
  matches: { userId: string; name: string; role: 'nominated' | 'reserve'; possibleHomonym: boolean }[];
  // The office has a technical assistance service of this process.
  impediment: boolean;
};

export type ExpertResult = { items: ExpertItem[]; total: number; needsArea?: true };

// The lead of a process is addressed by the CNJ number (masked), the same in every office.
export const leadParamSchema = z.object({ processNumber: processNumberSchema }).strict();

export type LeadDoc = {
  id: string;
  processNumber: string;
  status: LeadStatus;
  User?: string;
  notes?: string;
  proposalCents?: number;
  followUpOn?: string;
  specialty?: Specialty;
  stage?: ProspectStage;
  client?: Side;
  Case?: string;
  discardedAt?: Date;
  closedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

// What the repository writes: fields to set and fields to clear.
export type LeadChanges = { set: Record<string, unknown>; unset: string[] };

export type LeadRecord = Omit<LeadDoc, 'User' | 'Case'> & { userId?: string; caseId?: string };

// The DJEN copy of a process, read by the details page and the prefill.
export type ProspectProcessDoc = {
  processNumber: string;
  court: string;
  orgName: string;
  className?: string;
  CourtDivision?: string;
  specialties: Specialty[];
  stages: { stage: ProspectStage; day: string; closesOn?: string; cancelled: boolean }[];
  parties: { name: string; side: Side }[];
  lawyers: { name: string; oab: string; state: string; side?: Side }[];
  experts: { name: string; registration?: string; reserve: boolean; keys: string[] }[];
};

// A publication of the process, the newest first.
export type ProcessPublication = { id: string; day: string; link?: string; text: string; cancelled: boolean };

// The details page of a process: what the reading knows and the office's lead. Unlike a row of the lists, the
// division (an organ not yet placed) and the open stage (every deadline passed) may be missing.
export type ProcessDetail = Omit<AssistanceItem, 'division' | 'stage'> & {
  orgName: string;
  division?: { id: string; name: string; city: string; state: BrazilianState };
  stage?: AssistanceItem['stage'];
  stages: ProspectProcessDoc['stages'];
  // `workedWith`: services of the office with a party of the same name (no case or accent, AD-344) or a lawyer of
  // the same OAB.
  parties: { name: string; side: Side; workedWith: number }[];
  lawyers: { name: string; oab: string; state: string; side?: Side; workedWith: number }[];
  experts: { name: string; registration?: string; reserve: boolean }[];
  publications: ProcessPublication[];
};
