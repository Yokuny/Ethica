import { describe, expect, it } from 'vitest';
import type { CaseListItem } from '@/query/case.js';
import { caseExportColumns } from './case-columns.js';

const clientDistrict = (row: Partial<CaseListItem>) =>
  caseExportColumns(false)
    .find((column) => column.header === 'Cliente | Comarca')
    ?.value(row as CaseListItem);

describe('caseExportColumns: Cliente | Comarca', () => {
  it('assistência técnica com tribunal mostra o tribunal e a vara (AD-327)', () => {
    expect(
      clientDistrict({
        serviceType: 'technical_assistance',
        court: 'TRT12',
        division: '1ª Vara do Trabalho de Joinville',
        contractor: { name: 'Fulano' },
      }),
    ).toBe('TRT12 · 1ª Vara do Trabalho de Joinville');
  });

  it('assistência técnica sem tribunal e parceria mostram quem contratou', () => {
    expect(clientDistrict({ serviceType: 'technical_assistance', contractor: { name: 'Fulano' } })).toBe('Fulano');
    expect(clientDistrict({ serviceType: 'partnership', court: 'TJSC', contractor: { name: 'Beltrano' } })).toBe(
      'Beltrano',
    );
  });
});
