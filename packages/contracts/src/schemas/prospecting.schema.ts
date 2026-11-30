import { z } from 'zod';
import { partyNameKey } from './party.schema.js';

// Vocabulary of the DJEN reading (prospecção): what a publication tells about a case and its expert.
export const PROSPECT_STAGES = [
  'nomination',
  'reserve_list',
  'examination_ordered',
  'examination_scheduled',
  'report_filed',
  'expert_replaced',
] as const;
export type ProspectStage = (typeof PROSPECT_STAGES)[number];

export const SPECIALTIES = [
  'occupational_safety',
  'medical',
  'accounting',
  'civil_construction',
  'real_estate_appraisal',
  'handwriting',
  'mechanical_electrical',
  'traffic_accident',
  'psychology_social',
  'dentistry',
  'forensic_it',
  'physiotherapy',
] as const;
export type Specialty = (typeof SPECIALTIES)[number];

// Where a lead stands in the office's funnel; `closed` becomes a service, `discarded` leaves the list.
export const LEAD_STATUSES = ['new', 'analyzing', 'contacted', 'proposal_sent', 'closed', 'discarded'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

// The area a person works: a city, a radius around it and the specialties wanted (none = all).
export const prospectAreaSchema = z
  .object({
    ibgeCode: z.number('escolha a cidade').int(),
    radiusKm: z
      .number('informe o raio')
      .int('raio em km inteiros')
      .min(10, 'raio de 10 a 500 km')
      .max(500, 'raio de 10 a 500 km'),
    specialties: z.array(z.enum(SPECIALTIES)).max(SPECIALTIES.length),
  })
  .strict();
export type ProspectAreaInput = z.infer<typeof prospectAreaSchema>;

// Keys a publication may carry for the same expert: full name, and first + last name (middle names are often omitted).
export const personNameKeys = (name: string): string[] => {
  const words = name.trim().split(/\s+/);
  const firstAndLast = words.length > 1 ? partyNameKey(`${words[0]} ${words[words.length - 1]}`) : '';
  return [...new Set([partyNameKey(name), firstAndLast].filter(Boolean))];
};
