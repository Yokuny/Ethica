import { describe, expect, it } from 'vitest';
import { distanceKm, findMunicipality } from './municipalities.js';

describe('municipalities', () => {
  it('finds by state and name without accents or case', () => {
    expect(findMunicipality('SP', 'sao paulo')?.ibgeCode).toBe(3550308);
    expect(findMunicipality('SC', '  Joinville ')?.ibgeCode).toBe(4209102);
    expect(findMunicipality('GO', 'ABADIA DE GOIAS')?.ibgeCode).toBe(5200050);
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
});
