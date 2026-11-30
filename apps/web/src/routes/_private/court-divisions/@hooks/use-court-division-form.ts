import { type CreateCourtDivision, courtDivisionNoteSchema, createCourtDivisionSchema } from '@ethica/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import {
  type CourtDivisionRecord,
  createCourtDivisionMutation,
  saveCourtDivisionNoteMutation,
  updateCourtDivisionMutation,
} from '@/query/court-division.js';

// The form also edits the office's own note, saved apart from the shared division.
const formSchema = createCourtDivisionSchema.extend({ note: courtDivisionNoteSchema.shape.text.optional() });
type FormValues = CreateCourtDivision & { note?: string };

// Same form to register and edit; an emptied optional field is removed on the server.
export function useCourtDivisionForm({ division, onDone }: { division?: CourtDivisionRecord; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as unknown as Resolver<FormValues>,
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
      note: division?.note ?? '',
    },
  });
  const createMutation = useMutation(createCourtDivisionMutation(queryClient));
  const updateMutation = useMutation(updateCourtDivisionMutation(queryClient));
  const noteMutation = useMutation(saveCourtDivisionNoteMutation(queryClient));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isPending = createMutation.isPending || updateMutation.isPending || noteMutation.isPending;

  async function onSubmit({ note, ...data }: FormValues) {
    if (isPending) return;
    setErrorMessage(null);
    // Emptied field goes as '' so the server removes it (JSON drops `undefined`).
    const sent = Object.fromEntries(
      Object.entries(data).map(([key, value]) => [key, value ?? '']),
    ) as CreateCourtDivision;
    // Court type and state are fixed once registered; the other fields go as suggestions (AD-321).
    const { courtType: _courtType, state: _state, ...suggested } = sent;
    try {
      const saved = division
        ? await updateMutation.mutateAsync({ id: division.id, data: suggested })
        : await createMutation.mutateAsync(data);
      if ((note ?? '') !== (division?.note ?? '')) await noteMutation.mutateAsync({ id: saved.id, text: note ?? '' });
      onDone();
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending, errorMessage };
}
