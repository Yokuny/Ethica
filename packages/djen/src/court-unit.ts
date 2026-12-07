import type { BrazilianState, CourtType } from '@fielddesk/contracts';

export const COURT_STATES: Record<string, BrazilianState[]> = {
  TRT1: ['RJ'],
  TRT2: ['SP'],
  TRT3: ['MG'],
  TRT4: ['RS'],
  TRT5: ['BA'],
  TRT6: ['PE'],
  TRT7: ['CE'],
  TRT8: ['PA', 'AP'],
  TRT9: ['PR'],
  TRT10: ['DF', 'TO'],
  TRT11: ['AM', 'RR'],
  TRT12: ['SC'],
  TRT13: ['PB'],
  TRT14: ['RO', 'AC'],
  TRT15: ['SP'],
  TRT16: ['MA'],
  TRT17: ['ES'],
  TRT18: ['GO'],
  TRT19: ['AL'],
  TRT20: ['SE'],
  TRT21: ['RN'],
  TRT22: ['PI'],
  TRT23: ['MT'],
  TRT24: ['MS'],
  TJAC: ['AC'],
  TJAL: ['AL'],
  TJAM: ['AM'],
  TJAP: ['AP'],
  TJBA: ['BA'],
  TJCE: ['CE'],
  TJDFT: ['DF'],
  TJES: ['ES'],
  TJGO: ['GO'],
  TJMA: ['MA'],
  TJMG: ['MG'],
  TJMS: ['MS'],
  TJMT: ['MT'],
  TJPA: ['PA'],
  TJPB: ['PB'],
  TJPE: ['PE'],
  TJPI: ['PI'],
  TJPR: ['PR'],
  TJRJ: ['RJ'],
  TJRN: ['RN'],
  TJRO: ['RO'],
  TJRR: ['RR'],
  TJRS: ['RS'],
  TJSC: ['SC'],
  TJSE: ['SE'],
  TJSP: ['SP'],
  TJTO: ['TO'],
};

const CAPITALS: Record<BrazilianState, string> = {
  AC: 'Rio Branco',
  AL: 'Maceió',
  AP: 'Macapá',
  AM: 'Manaus',
  BA: 'Salvador',
  CE: 'Fortaleza',
  DF: 'Brasília',
  ES: 'Vitória',
  GO: 'Goiânia',
  MA: 'São Luís',
  MT: 'Cuiabá',
  MS: 'Campo Grande',
  MG: 'Belo Horizonte',
  PA: 'Belém',
  PB: 'João Pessoa',
  PR: 'Curitiba',
  PE: 'Recife',
  PI: 'Teresina',
  RJ: 'Rio de Janeiro',
  RN: 'Natal',
  RS: 'Porto Alegre',
  RO: 'Porto Velho',
  RR: 'Boa Vista',
  SC: 'Florianópolis',
  SP: 'São Paulo',
  SE: 'Aracaju',
  TO: 'Palmas',
};

const PREPOSITIONS = new Set(['de', 'da', 'do', 'das', 'dos', 'em']);

// TRT labor, TRF federal, the others civil.
export const courtTypeOf = (court: string): CourtType =>
  court.startsWith('TRT') ? 'labor' : court.startsWith('TRF') ? 'federal' : 'civil';

export type MunicipalityLookup = (
  state: BrazilianState,
  name: string,
) => { name: string; state: BrazilianState } | undefined;

// The city is a trailing piece of the unit name ("… de Santo André", "Catalão - 2ª Vara …"): the longest
// candidate wins ("São Bernardo do Campo" before "Campo"), and it must exist in the court's states.
export function cityOfUnit(
  court: string,
  unitName: string,
  findMunicipality: MunicipalityLookup,
): { state: BrazilianState; city: string } | undefined {
  const states = COURT_STATES[court];
  if (!states) return undefined;

  const find = (name: string) => {
    for (const state of states) {
      const found = findMunicipality(state, name);
      if (found) return { state, city: found.name };
    }
    return undefined;
  };

  for (const segment of unitName.split(/\s+-\s+|\s*\/\s*|(?<=\p{L})-\s+/u)) {
    const words = segment.trim().split(/\s+/);
    const isCapital =
      /^(da capital|do df)$/i.test(words.slice(-2).join(' ')) ||
      (court === 'TJSP' && /^foro (central|regional)/i.test(segment));
    if (isCapital) {
      const [state] = states;
      return state ? find(CAPITALS[state]) : undefined;
    }
    for (let start = 0; start < words.length; start++) {
      if (start > 0 && !PREPOSITIONS.has((words[start - 1] ?? '').toLowerCase())) continue;
      const found = find(words.slice(start).join(' '));
      if (found) return found;
    }
  }
  return undefined;
}

export const courtsOfStates = (states: BrazilianState[]): string[] =>
  Object.entries(COURT_STATES)
    .filter(([, courtStates]) => courtStates.some((state) => states.includes(state)))
    .map(([court]) => court);
