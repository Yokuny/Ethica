import {
  type AreaKind,
  type BrazilianState,
  type ProspectAreaInput,
  prospectAreaSchema,
  type Specialty,
} from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { type ProspectAreaRecord, saveProspectAreaMutation } from '@/query/prospecting.js';

export const DEFAULT_RADIUS_KM = 200;

// Every field of the three kinds; only those of the chosen kind are validated and sent.
export type AreaFormValues = {
  kind: AreaKind;
  state?: BrazilianState;
  ibgeCode?: number;
  radiusKm?: number;
  ibgeCodes: number[];
  specialties: Specialty[];
};

const fieldsOfKind = ({ kind, state, ibgeCode, radiusKm, ibgeCodes, specialties }: AreaFormValues) =>
  kind === 'radius'
    ? { kind, ibgeCode, radiusKm, specialties }
    : kind === 'state'
      ? { kind, state, specialties }
      : { kind, state, ibgeCodes, specialties };

const validate = zodResolver(prospectAreaSchema);
// The resolver returns the parsed input of the chosen kind, which is what `onSubmit` receives.
const resolver = ((values: AreaFormValues, context, options) =>
  validate(fieldsOfKind(values) as ProspectAreaInput, context, options as never)) as Resolver<AreaFormValues>;

// Same form to register and to edit an area; a new one is a radius of 200 km with no specialty checked yet.
export function useAreaForm({ area, onDone }: { area?: ProspectAreaRecord; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<AreaFormValues>({
    resolver,
    defaultValues: {
      kind: area?.kind ?? 'radius',
      state: area?.state,
      ibgeCode: area?.kind === 'radius' ? area.ibgeCode : undefined,
      radiusKm: area?.kind === 'radius' ? area.radiusKm : DEFAULT_RADIUS_KM,
      ibgeCodes: area?.kind === 'cities' ? area.cities.map(({ ibgeCode }) => ibgeCode) : [],
      specialties: area?.specialties ?? [],
    },
  });
  const mutation = useMutation(saveProspectAreaMutation(queryClient));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function onSubmit(data: AreaFormValues) {
    if (mutation.isPending) return;
    setErrorMessage(null);
    try {
      await mutation.mutateAsync({ id: area?.id, data: data as unknown as ProspectAreaInput });
      onDone();
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending: mutation.isPending, errorMessage };
}
