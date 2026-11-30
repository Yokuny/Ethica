import type { BrazilianState, ProspectAreaInput, Specialty } from '@ethica/contracts';
import { idSchema, prospectAreaSchema } from '@ethica/contracts';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type { ProspectAreaInput };
export { prospectAreaSchema };

export type ProspectingRouterDeps = { validToken: RequestHandler };

export const prospectAreaIdParamSchema = z.object({ id: idSchema }).strict();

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

export type ProspectAreasResult = { areas: ProspectAreaRecord[]; pendingOrgans: PendingOrgan[] };
