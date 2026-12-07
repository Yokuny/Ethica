import type { BrazilianState } from '@fielddesk/contracts';
import { Input } from '@fielddesk/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@fielddesk/ui/components/select';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { t } from '@/lib/helpers/translate.helper.js';
import { municipalitiesQuery } from '@/query/prospecting.js';

export type Municipality = { ibgeCode: number; name: string; state: BrazilianState };

export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

// State, then the city typed with the IBGE municipalities of that state as suggestions. A name only counts when it
// is one of them (names repeat across states); otherwise `onChange(undefined)`. One state = no state choice.
export function MunicipalityPicker({
  states,
  value,
  onChange,
  disabled,
}: {
  states: readonly BrazilianState[];
  value?: Municipality;
  onChange: (municipality: Municipality | undefined) => void;
  disabled?: boolean;
}) {
  const listId = useId();
  const [state, setState] = useState<BrazilianState | undefined>(
    value?.state ?? (states.length === 1 ? states[0] : undefined),
  );
  const [text, setText] = useState(value?.name ?? '');
  const municipalities = useQuery({ ...municipalitiesQuery(state as BrazilianState), enabled: Boolean(state) });

  function handleState(next: BrazilianState) {
    setState(next);
    setText('');
    onChange(undefined);
  }

  function handleText(next: string) {
    setText(next);
    const match = municipalities.data?.find((municipality) => fold(municipality.name) === fold(next));
    onChange(match && state ? { ...match, state } : undefined);
  }

  return (
    <div className="grid gap-2 sm:grid-cols-[6rem_1fr]">
      {states.length > 1 && (
        <Select
          items={states.map((item) => ({ value: item, label: item }))}
          value={state ?? null}
          disabled={disabled}
          onValueChange={(next) => next && handleState(next as BrazilianState)}
        >
          <SelectTrigger className="w-full" aria-label={t('state')}>
            <SelectValue placeholder={t('state')} />
          </SelectTrigger>
          <SelectContent>
            {states.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Input
        aria-label={t('city')}
        placeholder={t('example_judicial_district')}
        list={listId}
        autoComplete="off"
        disabled={disabled || !state || municipalities.isLoading}
        value={text}
        onChange={(event) => handleText(event.target.value)}
        className={states.length > 1 ? undefined : 'sm:col-span-2'}
      />
      <datalist id={listId}>
        {municipalities.data?.map((municipality) => (
          <option key={municipality.ibgeCode} value={municipality.name} />
        ))}
      </datalist>
    </div>
  );
}
