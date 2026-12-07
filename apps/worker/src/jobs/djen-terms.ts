import { DjenPublication, dateInDisplayTz } from '@fielddesk/db';
import { SPECIALTY_WORDS } from '@fielddesk/djen';
import type { MailProvider } from '@fielddesk/mail';
import { addDays, escapeHtml, isoWeek } from './format.js';

// Weekly review of new terms (Prospecção): what is written near "perit" in the publications the classification
// found a stage for but no specialty, so the team can grow the term base.
export type TermCandidate = { term: string; count: number; examples: string[] };

const STOP_WORDS = new Set(
  'para pelo pela pelos pelas como mais menos esta este estes estas esse essa esses essas isso aquele aquela '
    .concat(
      'sobre entre apos antes ate quando onde qual quais cujo cuja seus suas dele dela deles delas ainda tambem ',
      'sendo serem ser foi foram nos nas aos das dos com sem por que uma uns umas',
    )
    .split(' '),
);
const WINDOW = 120;
const EXAMPLE_LENGTH = 160;
const TOP = 30;

// Lowercase without accents, keeping each character's position so matches index the original text.
const fold = (text: string) =>
  Array.from(text, (char) => {
    const folded = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return folded.length === char.length ? folded : char;
  }).join('');

export const newTermCandidates = (publications: { text: string }[], known: string[]): TermCandidate[] => {
  const counts = new Map<string, { count: number; examples: string[] }>();
  const isKnown = (words: string[]) => words.some((word) => known.some((stem) => word.startsWith(stem)));
  for (const { text: raw } of publications) {
    const text = raw.normalize('NFC');
    const folded = fold(text);
    const seen = new Set<string>();
    for (const { index } of folded.matchAll(/perit/g)) {
      const words = (folded.slice(index, index + WINDOW).match(/[a-z]+/g) ?? []).slice(1);
      // A window that ends mid-word leaves a partial last word: drop it.
      if (/[a-z]/.test(folded[index + WINDOW - 1] ?? '') && /[a-z]/.test(folded[index + WINDOW] ?? '')) words.pop();
      const terms: string[][] = [];
      for (let i = 0; i < words.length; i += 1) {
        const word = words[i] as string;
        if (word.length < 4 || STOP_WORDS.has(word)) continue;
        terms.push([word]);
        const next = words[i + 1];
        if (next && next.length >= 4 && !STOP_WORDS.has(next)) terms.push([word, next]);
      }
      for (const parts of terms) {
        const term = parts.join(' ');
        if (seen.has(term) || isKnown(parts)) continue;
        seen.add(term);
        const entry = counts.get(term) ?? { count: 0, examples: [] };
        entry.count += 1;
        if (entry.examples.length < 2) {
          entry.examples.push(text.slice(Math.max(0, index - 20), index - 20 + EXAMPLE_LENGTH).replace(/\s+/g, ' '));
        }
        counts.set(term, entry);
      }
    }
  }
  return [...counts.entries()]
    .map(([term, { count, examples }]) => ({ term, count, examples }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term))
    .slice(0, TOP);
};

export const sendDjenTerms = async (
  deps: { mail: MailProvider; termsInbox?: string },
  now: Date = new Date(),
): Promise<{ candidates: number; sent?: boolean; skipped?: 'no_inbox' | 'no_candidates' }> => {
  const from = addDays(dateInDisplayTz(now), -7);
  const publications = await DjenPublication.find(
    { day: { $gte: from }, 'stages.0': { $exists: true }, 'specialties.0': { $exists: false } },
    { text: 1 },
  ).lean();
  const candidates = newTermCandidates(publications, SPECIALTY_WORDS);
  if (!deps.termsInbox) return { candidates: candidates.length, skipped: 'no_inbox' };
  if (candidates.length === 0) return { candidates: 0, skipped: 'no_candidates' };
  const rows = candidates
    .map(
      ({ term, count, examples }) =>
        `<li><strong>${escapeHtml(term)}</strong> (${count})<br/>${examples.map((example) => `<em>${escapeHtml(example)}</em>`).join('<br/>')}</li>`,
    )
    .join('');
  const html = `<p>Termos que aparecem perto de "perito" em publicações com etapa e sem especialidade, nos últimos 7 dias.</p><ol>${rows}</ol>`;
  const result = await deps.mail.send(
    deps.termsInbox,
    `Termos novos da Prospecção — semana ${isoWeek(dateInDisplayTz(now))}`,
    html,
  );
  return { candidates: candidates.length, sent: result.sent };
};
