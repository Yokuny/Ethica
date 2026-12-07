import type { BrazilianState } from '@fielddesk/contracts';
import { describe, expect, it } from 'vitest';
import { COURT_STATES, cityOfUnit, courtsOfStates, courtTypeOf } from './court-unit.js';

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
  'AL|palmeira dos indios': 'Palmeira dos Índios',
  'RJ|saquarema': 'Saquarema',
  'RJ|rio de janeiro': 'Rio de Janeiro',
  'AP|macapa': 'Macapá',
  'TO|palmas': 'Palmas',
  'SP|embu-guacu': 'Embu-Guaçu',
  'PA|belem': 'Belém',
};
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const find = (state: BrazilianState, name: string) => {
  const city = CITIES[`${state}|${fold(name)}`];
  return city ? { name: city, state } : undefined;
};

describe('courtTypeOf', () => {
  it('maps TRT to labor, TRF to federal and TJ to civil', () => {
    expect(courtTypeOf('TRT2')).toBe('labor');
    expect(courtTypeOf('TRF4')).toBe('federal');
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

describe('cityOfUnit (more formats)', () => {
  it('maps TJSP foro central and regional to the capital', () => {
    expect(cityOfUnit('TJSP', 'Foro Regional I - Santana - 5ª Vara Cível', find)).toEqual({
      state: 'SP',
      city: 'São Paulo',
    });
    expect(cityOfUnit('TJSP', 'Foro Central Cível - 2ª Vara de Falências', find)).toEqual({
      state: 'SP',
      city: 'São Paulo',
    });
  });

  it('splits a glued hyphen but keeps hyphenated names', () => {
    expect(cityOfUnit('TJRJ', 'Comarca de Saquarema- Cartório da 1ª Vara', find)).toEqual({
      state: 'RJ',
      city: 'Saquarema',
    });
    expect(cityOfUnit('TJRJ', 'Comarca da Capital- Cartório da 3ª Vara Cível', find)).toEqual({
      state: 'RJ',
      city: 'Rio de Janeiro',
    });
    expect(cityOfUnit('TJSP', '1ª Vara de Embu-Guaçu', find)).toEqual({ state: 'SP', city: 'Embu-Guaçu' });
  });

  it('drops a trailing slash suffix', () => {
    expect(cityOfUnit('TJAL', '2ª Vara de Palmeira dos Índios / Cível', find)).toEqual({
      state: 'AL',
      city: 'Palmeira dos Índios',
    });
  });

  it('maps "do DF" to Brasília', () => {
    expect(cityOfUnit('TJDFT', '4ª Vara da Fazenda Pública do DF', find)).toEqual({ state: 'DF', city: 'Brasília' });
  });

  it('resolves through the second state of a multi-state TRT', () => {
    expect(cityOfUnit('TRT10', '1ª Vara do Trabalho de Palmas', find)).toEqual({ state: 'TO', city: 'Palmas' });
    expect(cityOfUnit('TRT8', 'Vara do Trabalho de Macapá', find)).toEqual({ state: 'AP', city: 'Macapá' });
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

describe('courtsOfStates', () => {
  it('lists every court that touches the states', () => {
    expect(courtsOfStates(['SP'])).toEqual(expect.arrayContaining(['TRT2', 'TRT15', 'TJSP']));
    expect(courtsOfStates(['SP'])).not.toContain('TRT12');
  });

  it('joins the courts of both states of a border area', () => {
    const courts = courtsOfStates(['SC', 'RS']);
    expect(courts).toEqual(expect.arrayContaining(['TRT12', 'TJSC', 'TRT4', 'TJRS']));
  });
});
