import {
  AUTOMATION_RULES,
  CASE_FINISHED_CODES,
  type CourtMovement,
  type CourtPublication,
  type CourtTimeline,
  FEES_COLLECTION_CODES,
  isPaymentAvailable,
  isPaymentIntent,
} from '@fielddesk/contracts';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CaseRecord } from '@/query/case.js';

export type CourtMovementRow = {
  key: string;
  name: string;
  at: string;
  complements: string[];
  count: number;
  // A movement some rule reads (SGD-08): it brought, or may bring, a notice or a suggestion.
  rule: boolean;
};

const DEADLINE_ELAPSED = 1051;
const PUBLISHED = 92;
const MADE_AVAILABLE = 1061;
const RULE_CODES = new Set([
  ...AUTOMATION_RULES.flatMap((rule) => rule.codes),
  ...FEES_COLLECTION_CODES,
  ...CASE_FINISHED_CODES,
]);

// The court list without noise (SGD-08), newest first as it comes: no "Decurso de Prazo"; the "Disponibilização no
// Diário" that comes with a "Publicação" in the same minute is one line; the same document on the same day is one
// line with how many ("Alvará ×16").
export const courtMovementRows = (movements: CourtMovement[]): CourtMovementRow[] => {
  const published = new Set(
    movements.filter((movement) => movement.code === PUBLISHED).map((movement) => movement.at.slice(0, 16)),
  );
  const rows = new Map<string, CourtMovementRow>();
  for (const movement of movements) {
    if (movement.code === DEADLINE_ELAPSED) continue;
    if (movement.code === MADE_AVAILABLE && published.has(movement.at.slice(0, 16))) continue;
    const complements = movement.complements.flatMap((item) => (item.name ? [item.name] : []));
    const group = `${movement.at.slice(0, 10)}|${movement.code}|${complements.join('|')}`;
    const row = rows.get(group);
    if (row) {
      row.count += 1;
      continue;
    }
    rows.set(group, {
      key: movement.key,
      name: movement.name,
      at: movement.at,
      complements,
      count: 1,
      rule: RULE_CODES.has(movement.code) || isPaymentIntent(movement) || isPaymentAvailable(movement),
    });
  }
  return [...rows.values()];
};

type ManualMovement = CaseRecord['movements'][number];

// One line of "Movimentações" (AD-360): posted by hand on the case, published in the DJEN or a movement in code
// of the Datajud. `at` sorts and shows the day.
export type MovementRow = {
  key: string;
  at: Date;
  title: string;
  description?: string;
  origin: 'manual' | 'gazette' | 'court';
  manual?: ManualMovement;
  publication?: CourtPublication;
  rule?: boolean;
};

// Court movements shown: the newest, enough to read the recent history (counted after the noise is taken out).
const COURT_SHOWN = 30;
const noon = (day: string) => new Date(`${day}T12:00:00`);
const dayOf = (row: MovementRow) => new Date(row.at).setHours(0, 0, 0, 0);
const ORDER: Record<MovementRow['origin'], number> = { gazette: 0, manual: 1, court: 2 };

// The three sources in one list, newest first; on the same day, what says more comes first.
export const movementRows = (manual: ManualMovement[], timeline?: CourtTimeline): MovementRow[] =>
  [
    ...(timeline?.publications ?? []).map(
      (publication): MovementRow => ({
        key: `gazette-${publication.id}`,
        at: noon(publication.day),
        title: publication.kind,
        // Only the act: the line shows two lines of text, and the organ (the same on nearly every row) is in the dialog.
        description: publication.summary,
        origin: 'gazette',
        publication,
      }),
    ),
    ...manual.map(
      (movement): MovementRow => ({
        key: `manual-${movement.id}`,
        at: noon(movement.data),
        title: t(movement.type),
        description: movement.notes,
        origin: 'manual',
        manual: movement,
      }),
    ),
    ...courtMovementRows(timeline?.movements ?? [])
      .slice(0, COURT_SHOWN)
      .map(
        (row): MovementRow => ({
          key: `court-${row.key}`,
          at: new Date(row.at),
          title: row.count > 1 ? `${row.name} ×${row.count}` : row.name,
          description: row.complements.join(' · '),
          origin: 'court',
          rule: row.rule,
        }),
      ),
  ].sort((a, b) => dayOf(b) - dayOf(a) || ORDER[a.origin] - ORDER[b.origin]);
