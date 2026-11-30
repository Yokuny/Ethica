import type { CourtType } from '@ethica/contracts';

// The court's type by its acronym (TRT labor, TRF federal, the others civil): sides' labels and the service form.
export const courtType = (court: string): CourtType =>
  court.startsWith('TRT') ? 'labor' : court.startsWith('TRF') ? 'federal' : 'civil';
