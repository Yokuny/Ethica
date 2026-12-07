// Rule-based reading of a DJEN publication (text already cleaned): stage, specialty, experts and lawyers' side.
// Patterns run on text folded to lowercase without accents. Terms: .specs/features/prospeccao-djen/termos-especialidades.md.
import type { ProspectStage, Specialty } from '@fielddesk/contracts';
import type { DjenItem } from './client.js';

export type Classification = {
  stages: ProspectStage[];
  specialties: Specialty[];
  examinationDate?: string;
  deadlineDays?: number;
};

// Each pattern captures the date as day, month and year.
const SCHEDULED = [
  /\bpericia (?:sera realizada|designada|agendada) (?:para|no dia)\D{0,20}?(\d{1,2})\/(\d{1,2})\/(\d{4})/,
  /\bdesigno (?:o dia|a data de) (\d{1,2})\/(\d{1,2})\/(\d{4})[^.]{0,80}\bpericia/,
];

// Every pattern starts at a word boundary ("indefiro" is not "defiro") and the replacement ones need the expert as
// object: the boilerplate "escusar-se", "sob pena de destituição", "substituição processual" and "Juiz em substituição"
// shows up in most decisions.
const STAGE_PATTERNS: [ProspectStage, RegExp[]][] = [
  [
    'nomination',
    [
      /\bnomeio (?:(?:como|o|a) )?(?:para atuar como )?perit[oa]/,
      /\bperit[oa] nomead[oa]/,
      /\bnomeacao de perit/,
      /\bdesigno como perit[oa]/,
    ],
  ],
  [
    'reserve_list',
    [
      /\bem caso de recusa/,
      /\bna hipotese de recusa/,
      /\bnomeio,? sucessivamente\b/,
      /\bsucessivamente,? (?:(?:os|as|o|a) )?perit/,
    ],
  ],
  [
    'examination_ordered',
    [
      /\bdetermino a realizacao de (?:prova )?pericia/,
      /\bdefiro a (?:producao de )?prova pericial/,
      /\bdesigno pericia/,
    ],
  ],
  ['examination_scheduled', SCHEDULED],
  ['report_filed', [/\blaudo (?:pericial )?(?:juntado|apresentado|anexado)/, /\bmanifest(?:em|ar)-se sobre o laudo/]],
  [
    'expert_replaced',
    [
      /\b(?:acolho|defiro) a escusa\b/,
      /\bescusa d[oa] perit/,
      /\bdestitu(?:o|ido|ida|ir) (?:(?:o|a) )?perit/,
      /(?<!\bsob pena de )\bdestituicao d[oa] perit/,
      /\bem substituicao (?:ao|a) perit/,
      /\bnomeio,? em substituicao\b/,
      /(?<!\bsob pena de )\bsubstituicao d[oa] perit/,
    ],
  ],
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
    profession: ['cirurgiao?[- ]dentista', 'cro'],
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
      // Only specific terms: the electronic-signature footer ("assinatura eletrônica", "autenticidade e
      // integridade", biometria, geolocalização) is in almost every decision.
      'forense computacional',
      'informatica forense',
      'metadados',
      'hash[^.]{0,60}integridade',
      'integridade[^.]{0,60}hash',
    ],
  },
  physiotherapy: {
    profession: ['fisioterapeuta', 'crefito'],
    subject: ['ergonomia', 'analise ergonomica'],
  },
};

// Flat list of the words already used by the specialty terms (folded, regex marks dropped; a word cut at a
// `[oa]` stays as its stem), so the weekly review of new terms leaves out what the classification already knows.
export const SPECIALTY_WORDS: string[] = [
  ...new Set(
    Object.values(SPECIALTY_TERMS)
      .flatMap(({ profession, subject }) => [...profession, ...subject])
      .flatMap((term) => term.replace(/\[[^\]]*\]|\(\?:[^)]*\)|[?^\\]/g, ' ').split(/[^a-z]+/))
      .filter((word) => word.length >= 4),
  ),
];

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
  const windows = [...folded.matchAll(/peri[tc]/g)].map(({ index }) =>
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
  const date = SCHEDULED.map((pattern) => folded.match(pattern)).find(Boolean);
  if (date) result.examinationDate = `${date[3]}-${date[2]?.padStart(2, '0')}-${date[1]?.padStart(2, '0')}`;
  const deadline = stages.includes('report_filed') && folded.match(/no prazo (?:comum )?de (\d+)/);
  if (deadline) result.deadlineDays = Number(deadline[1]);
  return result;
};

export const isRelevant = (result: Classification) => result.stages.length > 0;

export type Expert = { name: string; registration?: string; reserve: boolean };

const NOMINATION_TRIGGERS = [
  /\bnomeio (?:(?:como|o|a) )?(?:para atuar como )?perit[oa]/g,
  /\bperit[oa] nomead[oa]/g,
  /\bdesigno como perit[oa]/g,
];
const RESERVE_TRIGGER = /\b(?:em caso|na hipotese) de recusa/g;
// Reserve names only count after the experts are named: "peritos", "nomeio sucessivamente".
const RESERVE_ANCHOR = /\bperit[oa]s?\b|\bnomeio,? sucessivamente\b/;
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
const NOT_A_NAME = new Set([
  'vara',
  'juizo',
  'tribunal',
  'comarca',
  'justica',
  'instituto',
  'ministerio',
  'conselho',
  'banco',
  'secretaria',
  'cejusc',
  'uniao',
  'estado',
  'municipio',
  'fazenda',
  'ltda',
  's.a.',
  's/a',
]);
// In all-caps text the run goes on into the sentence: it ends at the first of these words.
const SENTENCE_WORDS = new Set([
  'para',
  'que',
  'a',
  'o',
  'os',
  'as',
  'no',
  'na',
  'nos',
  'nas',
  'ao',
  'aos',
  'com',
  'em',
  'e',
  'sob',
  'pericia',
  'perito',
  'perita',
  'nomeado',
  'nomeada',
  'devera',
  'cpf',
]);
const CONNECTORS = new Set(['da', 'de', 'do', 'das', 'dos']);
const MAX_NAME_WORDS = 7;

const cleanName = (run: string) => {
  let words = run.split(/\s+/);
  while (words.length && LEADING.has(fold(words[0] ?? ''))) words.shift();
  const stop = words.findIndex((word) => SENTENCE_WORDS.has(fold(word)));
  words = words.slice(0, Math.min(stop < 0 ? words.length : stop, MAX_NAME_WORDS));
  while (words.length && (COUNCILS.includes(words.at(-1) ?? '') || CONNECTORS.has(fold(words.at(-1) ?? ''))))
    words.pop();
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
  const reserveList = reserves.flatMap(({ start, end }) => {
    const anchor = folded.slice(start, end).match(RESERVE_ANCHOR);
    if (!anchor) return [];
    return namesIn(source.slice(start + (anchor.index ?? 0) + anchor[0].length, end), true, false);
  });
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
