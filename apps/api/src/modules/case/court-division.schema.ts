import type {
  ApiMessageKey,
  BrazilianState,
  CourtDivisionCsvColumn,
  CourtDivisionNote,
  CourtDivisionSuggestionField,
  CourtDivisionVote,
  CourtType,
  CreateCourtDivision,
  UpdateCourtDivision,
} from '@fielddesk/contracts';
import {
  BRAZILIAN_STATES,
  COURTTYPES,
  courtDivisionNoteSchema,
  courtDivisionVoteSchema,
  createCourtDivisionSchema,
  idSchema,
  queryListSchema,
  updateCourtDivisionSchema,
} from '@fielddesk/contracts';
import { z } from 'zod';

export type { CourtDivisionNote, CourtDivisionVote, CreateCourtDivision, UpdateCourtDivision };
export { courtDivisionNoteSchema, courtDivisionVoteSchema, createCourtDivisionSchema, updateCourtDivisionSchema };

export const courtDivisionIdParamSchema = z.object({ id: idSchema }).strict();
export const courtDivisionSuggestionParamSchema = z.object({ id: idSchema, suggestionId: idSchema }).strict();

// Without pagination: the state and city filters already narrow it down (AD-151); 500 at most.
export const listCourtDivisionsQuerySchema = z
  .object({
    state: queryListSchema(z.enum(BRAZILIAN_STATES)),
    city: queryListSchema(z.string().trim().min(1).max(120)),
    courtType: queryListSchema(z.enum(COURTTYPES)),
  })
  .strict();
export type ListCourtDivisionsQuery = z.infer<typeof listCourtDivisionsQuerySchema>;

export const courtDivisionCitiesQuerySchema = z
  .object({ state: z.preprocess((value) => [value].flat(), z.array(z.enum(BRAZILIAN_STATES)).min(1)) })
  .strict();

export type CourtDivisionRecord = {
  id: string;
  courtType: CourtType;
  name: string;
  court?: string;
  state: BrazilianState;
  city: string;
  address?: string;
  phones?: string;
  email?: string;
  virtualDesk?: string;
  ibgeCode?: number;
  location?: { lat: number; lng: number };
  // The reading office's own note, absent when it has none.
  note?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CourtDivisionImportResult = {
  created: number;
  skipped: { line: number; name: string }[];
  rejected: { line: number; column?: CourtDivisionCsvColumn; reason: ApiMessageKey }[];
};

export type SuggestionVote = { Tenant: string; correct: boolean };

// A suggested value as the service handles it; without `id` it is not saved yet, without `Tenant` it is the system value.
export type CourtDivisionSuggestionItem = {
  id?: string;
  field: CourtDivisionSuggestionField;
  value: string;
  Tenant?: string;
  votes: SuggestionVote[];
  createdAt: Date;
};

export type CourtDivisionSuggestionRecord = {
  id: string;
  field: CourtDivisionSuggestionField;
  value: string;
  score: number;
  votes: number;
  // The reading office's vote, absent when it has not voted.
  myVote?: boolean;
};

// An organ of the DJEN publications placed in a city by the person (prospecção): the division it becomes.
export type DjenOrgan = {
  court: string;
  orgId: number;
  orgName: string;
  state: BrazilianState;
  city: string;
  ibgeCode: number;
  location: { lat: number; lng: number };
};

// Where the prospecting looks for divisions: these municipalities, or anywhere in these states.
export type DivisionArea = { ibgeCodes: number[]; states: BrazilianState[] };

// A division as the prospecting lists show it and measure the distance to (by its location or its municipality).
export type DivisionPlace = {
  id: string;
  name: string;
  state: BrazilianState;
  city: string;
  ibgeCode?: number;
  location?: { lat: number; lng: number };
};
