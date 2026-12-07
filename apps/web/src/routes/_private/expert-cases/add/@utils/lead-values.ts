import type { CreateCase, Side } from '@fielddesk/contracts';
import type { CaseFormValues } from '../../@interface/cases.interface.js';
import { DEFAULT_VALUES } from '../@consts/default-values.js';

// The form filled with the lead's process (prefill already cut to the case limits by the API): the first party of the
// chosen side is the client (AD-135) and, the technical assistance asking for a contractor, its name too.
export function leadValues(prefill: CreateCase, client?: Side): CaseFormValues {
  const clientIndex = client
    ? (prefill.parties ?? []).findIndex((party) => party.side === client && party.type === 'party')
    : -1;
  const parties = (prefill.parties ?? []).map((party, index) =>
    index === clientIndex ? { ...party, client: true } : party,
  );
  const name = parties[clientIndex]?.name;
  return { ...DEFAULT_VALUES, ...prefill, parties, ...(name && { contractor: { name } }) } as CaseFormValues;
}
