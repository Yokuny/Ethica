import type { SuggestionVote } from './court-division.schema.js';

// Score of a suggested value: correct votes minus wrong ones (AD-321).
export const scoreOf = (votes: SuggestionVote[]): number =>
  votes.reduce((score, vote) => score + (vote.correct ? 1 : -1), 0);

// The highest score wins; on a tie, the most recent value.
export const pickWinner = (items: { value: string; score: number; createdAt: Date }[]): string =>
  items.reduce((best, item) =>
    item.score > best.score || (item.score === best.score && item.createdAt > best.createdAt) ? item : best,
  ).value;

// One vote per office: its new vote replaces the previous one.
export const castVote = (votes: SuggestionVote[], tenantId: string, correct: boolean): SuggestionVote[] => [
  ...votes.filter((vote) => vote.Tenant !== tenantId),
  { Tenant: tenantId, correct },
];

// Same comparison as the unique index (COURT_DIVISION_COLLATION): case and accents ignored.
export const sameValue = (a: string, b: string): boolean => a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0;
