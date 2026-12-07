import {
  COURT_DIVISION_SUGGESTION_FIELDS,
  courtDivisionNoteSchema,
  createCourtDivisionSchema,
  type UpdateCourtDivision,
} from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type Resolver, type UseFormReturn, useForm } from 'react-hook-form';
import type { z } from 'zod';
import {
  type CourtDivisionRecord,
  createCourtDivisionMutation,
  saveCourtDivisionNoteMutation,
  updateCourtDivisionMutation,
} from '@/query/court-division.js';

// The shared fields and, on the division page, the office's own note (saved apart, private to the office).
const courtDivisionFormSchema = createCourtDivisionSchema.extend({
  note: courtDivisionNoteSchema.shape.text.optional(),
});
type CourtDivisionFormValues = z.infer<typeof courtDivisionFormSchema>;
export type CourtDivisionForm = UseFormReturn<CourtDivisionFormValues>;

// Registers a division or, with `division`, suggests what changed (AD-321) and saves the office's note when it changed.
export function useCourtDivisionForm({ division, onDone }: { division?: CourtDivisionRecord; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<CourtDivisionFormValues>({
    resolver: zodResolver(courtDivisionFormSchema) as unknown as Resolver<CourtDivisionFormValues>,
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

  async function onSubmit({ note, ...data }: CourtDivisionFormValues) {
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
        if ((note ?? '') !== (division.note ?? '')) {
          await noteMutation.mutateAsync({ id: division.id, text: note ?? '' });
        }
      }
      onDone();
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending, errorMessage };
}
