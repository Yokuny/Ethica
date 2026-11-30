import { describe, expect, it } from 'vitest';
import { castVote, pickWinner } from './court-division.suggestion.js';

describe('pickWinner (AD-321)', () => {
  const d1 = new Date('2026-11-01T10:00:00Z');
  const d2 = new Date('2026-11-02T10:00:00Z');

  it('no empate vence a mais recente', () => {
    expect(
      pickWinner([
        { value: 'a', score: 1, createdAt: d1 },
        { value: 'b', score: 1, createdAt: d2 },
      ]),
    ).toBe('b');
  });

  it('vence a maior pontuação', () => {
    expect(
      pickWinner([
        { value: 'a', score: 2, createdAt: d1 },
        { value: 'b', score: 1, createdAt: d2 },
      ]),
    ).toBe('a');
  });
});

describe('castVote', () => {
  it('o último voto do escritório vale', () => {
    const votes = castVote(castVote([], 't1', true), 't1', false);
    expect(votes).toEqual([{ Tenant: 't1', correct: false }]);
  });
});
