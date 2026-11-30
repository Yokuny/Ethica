import type { AreaKind } from '@ethica/contracts';

// Dictionary key of each kind of area.
export const AREA_KIND_LABELS: Record<AreaKind, string> = {
  radius: 'radius_around_city',
  state: 'whole_state',
  cities: 'cities_with_district',
};
