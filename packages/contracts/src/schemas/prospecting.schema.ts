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
