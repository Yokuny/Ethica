import { BRAZILIAN_STATES } from '@fielddesk/contracts';

// Councils written before the number or glued to the UF ("CREA-SC", "CRMSP"); the longest first, so "CRESS" is
// not read as "CRE" + "SS".
const COUNCILS = ['CREFITO', 'CONFEA', 'CRECI', 'CRESS', 'CREA', 'CRM', 'CRO', 'CRC', 'CRP', 'CAU', 'CRA', 'CFM'];

const STATES = new Set<string>(BRAZILIAN_STATES);

// The UF (if written, anywhere) and the digits of a professional registration: "CREA-SC 184822-0", "sc1848220" and
// "CREA 184822-0/SC" are SC + 1848220. A word left after the council is a UF only with exactly two letters.
const parse = (raw: string): { state?: string; digits: string } => {
  const upper = raw.toUpperCase();
  const words = (upper.match(/[A-Z]+/g) ?? []).map((word) => {
    const council = COUNCILS.find((name) => word.startsWith(name));
    return council ? word.slice(council.length) : word;
  });
  return { state: words.find((word) => STATES.has(word)), digits: upper.replace(/\D/g, '') };
};

// Two registrations are the same when the digits are equal and, if both write a UF, the UF too; the council is
// ignored ("CRM/SP 12.345" = "CRM 12345/SP" = "12345").
export const sameRegistration = (a: string, b: string): boolean => {
  const first = parse(a);
  const second = parse(b);
  if (!first.digits || first.digits !== second.digits) return false;
  return !first.state || !second.state || first.state === second.state;
};
