import { describe, expect, it } from 'vitest';
import { personNameKeys } from './prospecting.schema.js';

describe('personNameKeys', () => {
  it('nome completo e primeiro + último, sem acento nem caixa', () => {
    expect(personNameKeys('Maria da Silva Souza')).toEqual(['maria da silva souza', 'maria souza']);
  });

  it('nome de uma palavra só devolve um item', () => {
    expect(personNameKeys('Ângela')).toEqual(['angela']);
  });

  it('nome de duas palavras não repete', () => {
    expect(personNameKeys('Ana Lima')).toEqual(['ana lima']);
  });
});
