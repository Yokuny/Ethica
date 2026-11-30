// Rule-based reading of a DJEN publication (text already cleaned): stage, specialty, experts and lawyers' side.
// Patterns run on text folded to lowercase without accents. Terms: .specs/features/prospeccao-djen/termos-especialidades.md.
import type { DjenItem } from './client.js';

export type ProspectStage =
  | 'nomination'
  | 'reserve_list'
  | 'examination_ordered'
  | 'examination_scheduled'
  | 'report_filed'
  | 'expert_replaced';

export type Specialty =
  | 'occupational_safety'
  | 'medical'
  | 'accounting'
  | 'civil_construction'
  | 'real_estate_appraisal'
  | 'handwriting'
  | 'mechanical_electrical'
  | 'traffic_accident'
  | 'psychology_social'
  | 'dentistry'
  | 'forensic_it'
  | 'physiotherapy';

export type Classification = {
  stages: ProspectStage[];
  specialties: Specialty[];
  examinationDate?: string;
  deadlineDays?: number;
};

const SCHEDULED = /pericia (?:sera realizada|designada|agendada) (?:para|no dia)\D{0,20}?(\d{1,2})\/(\d{1,2})\/(\d{4})/;

const STAGE_PATTERNS: [ProspectStage, RegExp[]][] = [
  [
    'nomination',
    [
      /nomeio (?:(?:como|o|a) )?(?:para atuar como )?perit[oa]/,
      /perit[oa] nomead[oa]/,
      /nomeacao de perit/,
      /designo como perit[oa]/,
    ],
  ],
  ['reserve_list', [/em caso de recusa/, /na hipotese de recusa/, /sucessivamente/]],
  [
    'examination_ordered',
    [/determino a realizacao de (?:prova )?pericia/, /defiro a (?:producao de )?prova pericial/, /designo pericia/],
  ],
  ['examination_scheduled', [SCHEDULED]],
  ['report_filed', [/laudo (?:pericial )?(?:juntado|apresentado|anexado)/, /manifest(?:em|ar)-se sobre o laudo/]],
  ['expert_replaced', [/destitu/, /em substituicao/, /escusa/, /substituicao do perito/]],
];

// One entry per specialty: `profession` is read near "perit", `subject` anywhere when no profession matched.
// Bare "engenheiro" names no specialty (term base, finding 5), so traffic accident is read by subject only.
const SPECIALTY_TERMS: Record<Specialty, { profession: string[]; subject: string[] }> = {
  occupational_safety: {
    profession: ['engenheir[oa] de seguranca', 'seguranca do trabalho'],
    subject: [
      'insalubridade',
      'periculosidade',
      'agentes? insalubres?',
      'epis?',
      'ppra',
      'ppp',
      'fispq',
      'produtos quimicos manipulados',
    ],
  },
  medical: {
    profession: ['medic[oa]', 'crm', 'medicina do trabalho', 'clinico', 'psiquiatra', 'ortopedista'],
    subject: [
      'incapacidade laborativa',
      'nexo causal',
      'doenca ocupacional',
      'acidente de trabalho',
      'sequelas?',
      'incapacidade (?:permanente|temporaria)',
      'inss',
      'seguro',
      'interdicao',
    ],
  },
  accounting: {
    profession: ['contador(?:a)?', 'crc', 'economista', 'corecon'],
    subject: [
      'pericia contabil',
      'calculos de liquidacao',
      'liquidacao',
      'apuracao',
      'saldo',
      'juros',
      '(?:correcao|atualizacao) monetaria',
      'impugnacao aos calculos',
      'cumprimento de sentenca',
      'contrato bancario',
      'revisional',
    ],
  },
  civil_construction: {
    profession: ['engenheir[oa] civil', 'arquitet[oa]', 'cau'],
    subject: [
      'vicios construtivos',
      'infiltrac(?:ao|oes)',
      'rachaduras?',
      'desprendimento de revestimentos?',
      'habitabilidade',
      'custo dos reparos',
      'construtora',
      'obras?',
      'estruturais',
    ],
  },
  real_estate_appraisal: {
    profession: ['avaliador(?:a)?', 'corretor(?:a)? de imoveis', 'creci'],
    subject: [
      'avaliacao do imovel',
      'valor de mercado',
      'imovel penhorado',
      'matricula',
      'benfeitorias',
      'alienacao judicial',
      'leilao',
      'adjudicacao',
      'desapropriacao',
      'partilha',
      'usucapiao',
    ],
  },
  handwriting: {
    profession: ['grafotecnic[oa]', 'documentoscopia'],
    subject: [
      'pericia grafotecnica',
      'autenticidade da assinatura',
      'assinatura (?:aposta|atribuida)',
      'padroes graficos',
      'falsidade',
      'declaratoria de inexistencia',
      'contrato bancario impugnado',
    ],
  },
  mechanical_electrical: {
    profession: ['engenheir[oa] mecanic[oa]', 'engenheir[oa] eletricista'],
    subject: ['maquinas', 'equipamentos', 'instalac(?:ao|oes) eletricas?'],
  },
  traffic_accident: {
    profession: [],
    subject: ['acidente de transito', 'veiculos?', 'colisao'],
  },
  psychology_social: {
    profession: ['psicolog[oa]', 'assistente social', 'cress'],
    subject: [
      'estudo psicossocial',
      'estudo social',
      'guarda',
      'convivencia familiar',
      'genitores',
      'melhor interesse da crianca',
      'dinamica familiar',
    ],
  },
  dentistry: {
    profession: ['cirurgia[oa]-dentista', 'cro'],
    subject: [
      'prova odontologica',
      'procedimentos odontologicos',
      'prontuario odontologico',
      'implantes',
      'ortodontia',
      'bucomaxilofacial',
    ],
  },
  forensic_it: {
    profession: ['perit[oa] em informatica', 'tecnologia da informacao'],
    subject: [
      'forense computacional',
      'metadados',
      'hash',
      'autenticidade e integridade',
      'biometria facial',
      'geolocalizacao',
      'assinatura eletronica',
    ],
  },
  physiotherapy: {
    profession: ['fisioterapeuta', 'crefito'],
    subject: ['ergonomia', 'analise ergonomica'],
  },
};

const wordsPattern = (terms: string[]) => (terms.length ? new RegExp(`\\b(?:${terms.join('|')})\\b`) : undefined);
const SPECIALTY_PATTERNS = Object.entries(SPECIALTY_TERMS).map(([specialty, terms]) => ({
  specialty: specialty as Specialty,
  profession: wordsPattern(terms.profession),
  subject: wordsPattern(terms.subject),
}));

const PROFESSION_WINDOW = 250;

// Lowercase without accents, keeping each character's position so matches index the original text.
const fold = (text: string) =>
  Array.from(text, (char) => {
    const folded = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return folded.length === char.length ? folded : char;
  }).join('');

const specialtiesOf = (folded: string): Specialty[] => {
  const windows = [...folded.matchAll(/perit/g)].map(({ index }) =>
    folded.slice(Math.max(0, index - PROFESSION_WINDOW), index + PROFESSION_WINDOW),
  );
  const byProfession = SPECIALTY_PATTERNS.filter(
    ({ profession }) => profession && windows.some((window) => profession.test(window)),
  );
  const found = byProfession.length ? byProfession : SPECIALTY_PATTERNS.filter(({ subject }) => subject?.test(folded));
  return found.map(({ specialty }) => specialty);
};

export const classify = (text: string): Classification => {
  const folded = fold(text.normalize('NFC'));
  const stages = STAGE_PATTERNS.filter(([, patterns]) => patterns.some((pattern) => pattern.test(folded))).map(
    ([stage]) => stage,
  );
  const result: Classification = { stages, specialties: specialtiesOf(folded) };
  const date = folded.match(SCHEDULED);
  if (date) result.examinationDate = `${date[3]}-${date[2]?.padStart(2, '0')}-${date[1]?.padStart(2, '0')}`;
  const deadline = stages.includes('report_filed') && folded.match(/no prazo (?:comum )?de (\d+)/);
  if (deadline) result.deadlineDays = Number(deadline[1]);
  return result;
};

export const isRelevant = (result: Classification) => result.stages.length > 0;

export type Expert = { name: string; registration?: string; reserve: boolean };

const NOMINATION_TRIGGERS = [
  /nomeio (?:(?:como|o|a) )?(?:para atuar como )?perit[oa]/g,
  /perit[oa] nomead[oa]/g,
  /designo como perit[oa]/g,
];
const RESERVE_TRIGGER = /(?:em caso|na hipotese) de recusa/g;
const COUNCILS = ['CRM', 'CREA', 'CRC', 'CRO', 'CRP', 'CRECI', 'CAU', 'CRESS', 'CREFITO', 'CORECON'];
// A run of capitalized words, optionally after a title (Dr., Sra.) and joined by "da", "de", "dos"…
const NAME =
  /(?:(?:[DdSs][Rr][Aa]?|[DdSs][Rr]\([Aa]\))\.\s+)?(\p{Lu}[\p{L}'’-]*(?:\s+(?:d[aeo]s?\s+)?\p{Lu}[\p{L}'’-]*)+)/gu;
const REGISTRATION = new RegExp(
  `\\b(?:${COUNCILS.join('|')})\\b(?:[/\\s-]*[A-Z]{2}\\b)?[\\s:nº°.-]*\\d[\\d./-]*(?:[/\\s-]?[A-Z]{2}\\b)?`,
);
// Capitalized words that open or close a run but are not part of a name.
const LEADING = new Set([
  'nomeio',
  'como',
  'o',
  'a',
  'os',
  'as',
  'perito',
  'perita',
  'peritos',
  'peritas',
  'sucessivamente',
]);
const NOT_A_NAME = new Set(['vara', 'juizo', 'tribunal', 'comarca', 'justica', 'instituto', 'ministerio']);

const cleanName = (run: string) => {
  const words = run.split(/\s+/);
  while (words.length && LEADING.has(fold(words[0] ?? ''))) words.shift();
  while (words.length && COUNCILS.includes(words.at(-1) ?? '')) words.pop();
  if (words.length < 2 || words.some((word) => NOT_A_NAME.has(fold(word)))) return undefined;
  return words.join(' ');
};

// Names in `segment`, each with the council registration written before the next name.
const namesIn = (segment: string, reserve: boolean, first: boolean): Expert[] => {
  const runs = [...segment.matchAll(NAME)];
  const experts: Expert[] = [];
  for (const [position, run] of runs.entries()) {
    const name = cleanName(run[1] ?? '');
    if (!name) continue;
    // The nominee comes right after the trigger: only lowercase words and punctuation in between.
    if (first && !/^[\s\p{Ll},:;().-]*$/u.test(segment.slice(0, run.index))) break;
    const end = (run.index ?? 0) + run[0].length;
    const registration = segment.slice(end, runs[position + 1]?.index ?? end + 60).match(REGISTRATION)?.[0];
    experts.push({ name, ...(registration && { registration: registration.replace(/[./-]+$/, '') }), reserve });
    if (first) break;
  }
  return experts;
};

const sentenceEnd = (text: string, from: number, limit: number) => {
  const end = text.slice(from, from + limit).search(/(?<![DdSs][Rr][Aa]?|\([Aa]\))\.(?:\s|$)/);
  return end < 0 ? Math.min(text.length, from + limit) : from + end;
};

export const expertNames = (text: string): Expert[] => {
  const source = text.normalize('NFC');
  const folded = fold(source);
  const reserves = [...folded.matchAll(RESERVE_TRIGGER)].map(({ index, 0: match }) => {
    const start = index + match.length;
    return { start, end: sentenceEnd(source, start, 400) };
  });
  const inReserve = (position: number) => reserves.some(({ start, end }) => position >= start && position < end);
  const nominees = NOMINATION_TRIGGERS.flatMap((trigger) => [...folded.matchAll(trigger)])
    .filter(({ index }) => !inReserve(index))
    .sort((left, right) => left.index - right.index)
    .flatMap(({ index, 0: match }) => {
      const start = index + match.length;
      return namesIn(source.slice(start, sentenceEnd(source, start, 160)), false, true);
    });
  const reserveList = reserves.flatMap(({ start, end }) => namesIn(source.slice(start, end), true, false));
  const seen = new Set<string>();
  return [...nominees, ...reserveList].filter(({ name }) => {
    const key = fold(name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const oabKey = (lawyer: { numero_oab?: string; uf_oab?: string }) =>
  lawyer.numero_oab ? `${lawyer.uf_oab ?? ''}${lawyer.numero_oab}`.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';

export type LawyerSide = 'plaintiff' | 'defendant';
const SIDE_BY_POLO: Record<string, LawyerSide> = { A: 'plaintiff', P: 'defendant' };

// DJEN gives the parties' side, not the lawyers': a publication addressed to one side only tells it. A lawyer seen on
// both sides stays out (side to confirm).
export const lawyerSides = (items: DjenItem[]): Map<string, LawyerSide> => {
  const sides = new Map<string, LawyerSide>();
  const conflicting = new Set<string>();
  for (const item of items) {
    const polos = new Set((item.destinatarios ?? []).map(({ polo }) => polo));
    const side = polos.size === 1 ? SIDE_BY_POLO[[...polos][0] ?? ''] : undefined;
    if (!side) continue;
    for (const { advogado } of item.destinatarioadvogados ?? []) {
      const key = oabKey(advogado);
      if (!key || conflicting.has(key)) continue;
      const known = sides.get(key);
      if (known && known !== side) {
        sides.delete(key);
        conflicting.add(key);
      } else sides.set(key, side);
    }
  }
  return sides;
};
