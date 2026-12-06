import { describe, expect, it } from 'vitest';
import { transactionsSearchSchema } from './transactions.interface.js';

describe('busca do Financeiro', () => {
  it('aceita a natureza e a categoria do link do Dashboard', () => {
    expect(transactionsSearchSchema.parse({ kind: 'income', category: 'fixed_fees' })).toMatchObject({
      kind: 'income',
      category: 'fixed_fees',
    });
  });

  it('valor desconhecido no link abre a lista sem o filtro, sem erro', () => {
    const search = transactionsSearchSchema.parse({ kind: 'x', state: 'y', category: 'xyz' });
    expect(search).toMatchObject({ page: 1, limit: 20 });
    expect(search.kind).toBeUndefined();
    expect(search.state).toBeUndefined();
    expect(search.category).toBeUndefined();
  });
});
