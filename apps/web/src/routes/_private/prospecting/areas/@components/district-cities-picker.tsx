import type { BrazilianState } from '@fielddesk/contracts';
import { Input } from '@fielddesk/ui/components/input';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Checkbox } from '@/components/checkbox.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { districtCitiesQuery, type MunicipalityOption } from '@/query/prospecting.js';
import { fold } from './municipality-picker.js';

// The cities of the state with a district, to check, filtered by the typed name. The cities already saved stay in
// the list even when the base of divisions no longer has them.
export function DistrictCitiesPicker({
  state,
  saved,
  value,
  onChange,
}: {
  state: BrazilianState;
  saved: MunicipalityOption[];
  value: number[];
  onChange: (ibgeCodes: number[]) => void;
}) {
  const query = useQuery(districtCitiesQuery(state));
  const [filter, setFilter] = useState('');
  const options = useMemo(() => {
    const byCode = new Map([...saved, ...(query.data ?? [])].map((city) => [city.ibgeCode, city]));
    return [...byCode.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [saved, query.data]);
  const shown = options.filter((city) => fold(city.name).includes(fold(filter)));

  return (
    <div className="grid gap-2">
      <Input
        aria-label={t('search')}
        placeholder={t('search')}
        autoComplete="off"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      {query.isLoading ? (
        <DefaultLoading />
      ) : !shown.length ? (
        <ItemDescription>{t('not_found')}</ItemDescription>
      ) : (
        <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
          {shown.map((city) => (
            <Checkbox
              key={city.ibgeCode}
              label={city.name}
              checked={value.includes(city.ibgeCode)}
              onCheckedChange={(checked) =>
                onChange(checked ? [...value, city.ibgeCode] : value.filter((ibgeCode) => ibgeCode !== city.ibgeCode))
              }
            />
          ))}
        </div>
      )}
      <ItemDescription>{`${value.length} ${t('of')} ${options.length} ${t('cities').toLowerCase()}`}</ItemDescription>
    </div>
  );
}
