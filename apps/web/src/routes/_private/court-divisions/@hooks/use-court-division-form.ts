import {
  COURT_DIVISION_SUGGESTION_FIELDS,
  type CreateCourtDivision,
  createCourtDivisionSchema,
  type UpdateCourtDivision,
} from '@ethica/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import {
  type CourtDivisionRecord,
  createCourtDivisionMutation,
  updateCourtDivisionMutation,
} from '@/query/court-division.js';

// Same form to register and to suggest a change; court type and state are only chosen on registering.
export function useCourtDivisionForm({ division, onDone }: { division?: CourtDivisionRecord; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<CreateCourtDivision>({
    resolver: zodResolver(createCourtDivisionSchema) as unknown as Resolver<CreateCourtDivision>,
    defaultValues: {
      courtType: division?.courtType ?? 'labor',
      name: division?.name ?? '',
      court: division?.court ?? '',
      state: division?.state,
      city: division?.city ?? '',
      address: division?.address ?? '',
      phones: division?.phones ?? '',
      email: division?.email ?? '',
      virtualDesk: division?.virtualDesk ?? '',
    },
  });
  const createMutation = useMutation(createCourtDivisionMutation(queryClient));
  const updateMutation = useMutation(updateCourtDivisionMutation(queryClient));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isPending = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(data: CreateCourtDivision) {
    if (isPending) return;
    setErrorMessage(null);
    try {
      if (!division) {
        await createMutation.mutateAsync(data);
      } else {
        // Only what changed is suggested (AD-321); an emptied field goes as '' so the server removes it.
        const changes: UpdateCourtDivision = {};
        for (const field of COURT_DIVISION_SUGGESTION_FIELDS) {
          if ((data[field] ?? '') !== (division[field] ?? '')) changes[field] = data[field] ?? '';
        }
        if (Object.keys(changes).length) await updateMutation.mutateAsync({ id: division.id, data: changes });
      }
      onDone();
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending, errorMessage };
}
