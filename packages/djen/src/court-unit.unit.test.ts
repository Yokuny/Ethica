import type { BrazilianState } from '@ethica/contracts';
import { describe, expect, it } from 'vitest';
import { COURT_STATES, cityOfUnit, courtTypeOf } from './court-unit.js';

const CITIES: Record<string, string> = {
  'SP|santo andre': 'Santo André',
  'SP|sao paulo': 'São Paulo',
  'SP|sao bernardo do campo': 'São Bernardo do Campo',
  'SP|campinas': 'Campinas',
  'SP|campo': 'Campo Errado',
  'GO|catalao': 'Catalão',
  'CE|camocim': 'Camocim',
  'DF|taguatinga': 'Taguatinga',
  'DF|brasilia': 'Brasília',
  'PE|recife': 'Recife',
  'PA|belem': 'Belém',
};
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const find = (state: BrazilianState, name: string) => {
  const city = CITIES[`${state}|${fold(name)}`];
  return city ? { name: city, state } : undefined;
};

describe('courtTypeOf', () => {
  it('maps TRT to labor and TJ to civil', () => {
    expect(courtTypeOf('TRT2')).toBe('labor');
    expect(courtTypeOf('TJSP')).toBe('civil');
    expect(courtTypeOf('TJDFT')).toBe('civil');
  });
});

describe('COURT_STATES', () => {
  it('covers every court with its states', () => {
    expect(Object.keys(COURT_STATES)).toHaveLength(24 + 27);
    expect(COURT_STATES.TRT2).toEqual(['SP']);
    expect(COURT_STATES.TRT15).toEqual(['SP']);
    expect(COURT_STATES.TRT8).toEqual(['PA', 'AP']);
    expect(COURT_STATES.TRT10).toEqual(['DF', 'TO']);
    expect(COURT_STATES.TRT11).toEqual(['AM', 'RR']);
    expect(COURT_STATES.TRT14).toEqual(['RO', 'AC']);
    expect(COURT_STATES.TRT1).toEqual(['RJ']);
    expect(COURT_STATES.TJDFT).toEqual(['DF']);
    expect(COURT_STATES.TJGO).toEqual(['GO']);
  });
});

describe('cityOfUnit', () => {
  it('reads each name format', () => {
    expect(cityOfUnit('TRT2', '3ª Vara do Trabalho de Santo André', find)).toEqual({
      state: 'SP',
      city: 'Santo André',
    });
    expect(cityOfUnit('TRT2', '51ª Vara do Trabalho de São Paulo', find)).toEqual({ state: 'SP', city: 'São Paulo' });
    expect(cityOfUnit('TRT18', 'VARA DO TRABALHO DE CATALÃO', find)).toEqual({ state: 'GO', city: 'Catalão' });
    expect(cityOfUnit('TJSP', '7ª Vara Cível da Comarca de São Bernardo do Campo', find)).toEqual({
      state: 'SP',
      city: 'São Bernardo do Campo',
    });
    expect(cityOfUnit('TJCE', '2ª Vara da Comarca de Camocim', find)).toEqual({ state: 'CE', city: 'Camocim' });
    expect(cityOfUnit('TJGO', 'Catalão - 2ª Vara de Família', find)).toEqual({ state: 'GO', city: 'Catalão' });
    expect(cityOfUnit('TRT15', 'LIQ1 - Campinas', find)).toEqual({ state: 'SP', city: 'Campinas' });
    expect(cityOfUnit('TJDFT', '1ª Vara Cível de Taguatinga', find)).toEqual({ state: 'DF', city: 'Taguatinga' });
    expect(cityOfUnit('TRT6', '2ª Vara do Trabalho do Recife', find)).toEqual({ state: 'PE', city: 'Recife' });
  });

  it('maps "da Capital" to the capital of the court state', () => {
    expect(cityOfUnit('TJSP', 'Seção A da 2ª Vara Cível da Capital', find)).toEqual({ state: 'SP', city: 'São Paulo' });
  });

  it('tries the states of a multi-state TRT', () => {
    expect(cityOfUnit('TRT8', '1ª Vara do Trabalho de Belém', find)).toEqual({ state: 'PA', city: 'Belém' });
  });

  it('returns undefined without a city or with a city of another state', () => {
    expect(cityOfUnit('TJSP', 'Vara Única', find)).toBeUndefined();
    expect(cityOfUnit('TJSP', '1ª Vara do Trabalho de Catalão', find)).toBeUndefined();
    expect(cityOfUnit('TJXX', '1ª Vara de Recife', find)).toBeUndefined();
  });
});
