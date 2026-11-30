import { type ProspectAreaInput, prospectAreaSchema, SPECIALTIES } from '@ethica/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { type ProspectAreaRecord, saveProspectAreaMutation } from '@/query/prospecting.js';

export const DEFAULT_RADIUS_KM = 200;

// Same form to register and to edit an area; a new one starts at 200 km with every specialty (none saved = all).
export function useAreaForm({ area, onDone }: { area?: ProspectAreaRecord; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<ProspectAreaInput>({
    resolver: zodResolver(prospectAreaSchema) as unknown as Resolver<ProspectAreaInput>,
    defaultValues: {
      ibgeCode: area?.ibgeCode,
      radiusKm: area?.radiusKm ?? DEFAULT_RADIUS_KM,
      specialties: area?.specialties.length ? area.specialties : [...SPECIALTIES],
    },
  });
  const mutation = useMutation(saveProspectAreaMutation(queryClient));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function onSubmit(data: ProspectAreaInput) {
    if (mutation.isPending || !data.specialties.length) return;
    setErrorMessage(null);
    try {
      await mutation.mutateAsync({ id: area?.id, data });
      onDone();
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending: mutation.isPending, errorMessage };
}
