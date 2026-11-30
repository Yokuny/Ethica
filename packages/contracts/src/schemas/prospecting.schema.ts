import { z } from 'zod';
import { clearable } from './case.schema.js';
import { BRAZILIAN_STATES } from './court-division.schema.js';
import { calendarDateSchema } from './date.schema.js';
import { idSchema } from './id.schema.js';
import { partyNameKey, SIDES } from './party.schema.js';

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
// The statuses the person moves a lead through; closing and discarding have their own action.
export const OPEN_LEAD_STATUSES = ['new', 'analyzing', 'contacted', 'proposal_sent'] as const;

// Creates or updates the office's lead of a process; only the fields sent change. `null` clears a field
// (`clearable`, AD-177); `notes` is cleared by an empty text.
export const updateLeadSchema = z
  .object({
    status: z.enum(OPEN_LEAD_STATUSES).optional(),
    userId: clearable(idSchema),
    notes: z.string().trim().max(2000, 'observações inválidas').optional(),
    proposalCents: clearable(z.number().int('valor deve ser inteiro').min(0, 'valor não pode ser negativo')),
    followUpOn: clearable(calendarDateSchema),
    specialty: clearable(z.enum(SPECIALTIES)),
    stage: clearable(z.enum(PROSPECT_STAGES)),
  })
  .strict();
export type UpdateLead = z.infer<typeof updateLeadSchema>;

// The lead became this service of the office (technical assistance of the same process), hired by this side.
export const closeLeadSchema = z.object({ caseId: idSchema, client: z.enum(SIDES) }).strict();
export type CloseLead = z.infer<typeof closeLeadSchema>;

// How an area is drawn: a radius around a city, a whole state or a list of cities (those with a district).
export const AREA_KINDS = ['radius', 'state', 'cities'] as const;
export type AreaKind = (typeof AREA_KINDS)[number];

export const AREA_CITIES_MAX = 300;

const areaSpecialties = z
  .array(z.enum(SPECIALTIES))
  .min(1, 'marque ao menos uma especialidade')
  .max(SPECIALTIES.length);

// The area a person works, by kind, with the specialties wanted (at least one).
export const prospectAreaSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('radius'),
      ibgeCode: z.number('escolha a cidade').int(),
      radiusKm: z
        .number('informe o raio')
        .int('raio em km inteiros')
        .min(10, 'raio de 10 a 500 km')
        .max(500, 'raio de 10 a 500 km'),
      specialties: areaSpecialties,
    })
    .strict(),
  z
    .object({
      kind: z.literal('state'),
      state: z.enum(BRAZILIAN_STATES, 'escolha o estado'),
      specialties: areaSpecialties,
    })
    .strict(),
  z
    .object({
      kind: z.literal('cities'),
      state: z.enum(BRAZILIAN_STATES, 'escolha o estado'),
      ibgeCodes: z
        .array(z.number().int())
        .min(1, 'marque ao menos uma cidade')
        .max(AREA_CITIES_MAX, `até ${AREA_CITIES_MAX} cidades`),
      specialties: areaSpecialties,
    })
    .strict(),
]);
export type ProspectAreaInput = z.infer<typeof prospectAreaSchema>;

// Keys a publication may carry for the same expert: full name, and first + last name (middle names are often omitted).
export const personNameKeys = (name: string): string[] => {
  const words = name.trim().split(/\s+/);
  const firstAndLast = words.length > 1 ? partyNameKey(`${words[0]} ${words[words.length - 1]}`) : '';
  return [...new Set([partyNameKey(name), firstAndLast].filter(Boolean))];
};
