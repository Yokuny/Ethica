import { describe, expect, it } from 'vitest';
import {
  areaStates,
  distanceKm,
  findMunicipality,
  municipalitiesOf,
  municipalitiesWithin,
  municipalityByCode,
} from './municipalities.js';

describe('municipalities', () => {
  it('finds by state and name without accents or case', () => {
    expect(findMunicipality('SP', 'sao paulo')?.ibgeCode).toBe(3550308);
    expect(findMunicipality('SC', '  Joinville ')?.ibgeCode).toBe(4209102);
    expect(findMunicipality('GO', 'ABADIA DE GOIAS')?.ibgeCode).toBe(5200050);
  });

  it('finds by IBGE code', () => {
    expect(municipalityByCode(3550308)?.name).toBe('São Paulo');
    expect(municipalityByCode(1)).toBeUndefined();
  });

  it('lists the municipalities of a state by name', () => {
    const names = municipalitiesOf('SP').map((municipality) => municipality.name);
    expect(names).toHaveLength(645);
    expect(names[0]).toBe('Adamantina');
    expect(names).toContain('São Paulo');
    expect(names).not.toContain('Joinville');
  });

  it('does not find a city in the wrong state', () => {
    expect(findMunicipality('SP', 'Joinville')).toBeUndefined();
  });

  it('computes the haversine distance', () => {
    const a = findMunicipality('SP', 'São Paulo');
    const b = findMunicipality('SC', 'Joinville');
    if (!a || !b) throw new Error('missing municipality');
    const km = distanceKm(a, b);
    expect(km).toBeGreaterThan(370);
    expect(km).toBeLessThan(400);
    expect(distanceKm(a, a)).toBe(0);
  });

  it('lists the municipalities inside a radius', () => {
    const center = findMunicipality('SC', 'Florianópolis');
    if (!center) throw new Error('missing municipality');
    const names = municipalitiesWithin(center, 10).map((municipality) => municipality.name);
    expect(names).toContain('Florianópolis');
    expect(names).toContain('São José');
    expect(names).not.toContain('Joinville');
  });

  it('crosses a state border', () => {
    const center = findMunicipality('SC', 'Itapiranga');
    if (!center) throw new Error('missing municipality');
    const states = new Set(municipalitiesWithin(center, 60).map((municipality) => municipality.state));
    expect(states).toEqual(new Set(['SC', 'RS']));
  });

  it('tells the states an area reaches by its kind', () => {
    const center = findMunicipality('SC', 'Itapiranga');
    if (!center) throw new Error('missing municipality');
    expect(new Set(areaStates({ kind: 'radius', state: 'SC', location: center, radiusKm: 60 }))).toEqual(
      new Set(['SC', 'RS']),
    );
    expect(areaStates({ kind: 'state', state: 'MG' })).toEqual(['MG']);
    expect(areaStates({ kind: 'cities', state: 'BA' })).toEqual(['BA']);
  });
});
