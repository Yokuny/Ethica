import type { BrazilianState } from '@fielddesk/contracts';
import data from './data/municipalities.json' with { type: 'json' };

export type Municipality = {
  ibgeCode: number;
  name: string;
  state: BrazilianState;
  lat: number;
  lng: number;
};

const EARTH_RADIUS_KM = 6371;

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

const byStateAndName = new Map<string, Municipality>();
const byCode = new Map<number, Municipality>();
for (const municipality of data as Municipality[]) {
  byStateAndName.set(`${municipality.state}|${fold(municipality.name)}`, municipality);
  byCode.set(municipality.ibgeCode, municipality);
}

export function findMunicipality(state: BrazilianState, name: string): Municipality | undefined {
  return byStateAndName.get(`${state}|${fold(name)}`);
}

export function municipalityByCode(ibgeCode: number): Municipality | undefined {
  return byCode.get(ibgeCode);
}

export function municipalitiesOf(state: BrazilianState): Municipality[] {
  return (data as Municipality[])
    .filter((municipality) => municipality.state === state)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

type Point = { lat: number; lng: number };

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function municipalitiesWithin(center: Point, radiusKm: number): Municipality[] {
  return (data as Municipality[]).filter((municipality) => distanceKm(center, municipality) <= radiusKm);
}

// The states an area of the prospecting reaches: those of the municipalities inside a radius, or the area's own
// state (a whole state, or cities of one state). The courts read and listed are those of these states.
export function areaStates(area: {
  kind: string;
  state: BrazilianState;
  location?: Point;
  radiusKm?: number;
}): BrazilianState[] {
  if (area.kind !== 'radius' || !area.location || area.radiusKm === undefined) return [area.state];
  return [...new Set(municipalitiesWithin(area.location, area.radiusKm).map(({ state }) => state))];
}
