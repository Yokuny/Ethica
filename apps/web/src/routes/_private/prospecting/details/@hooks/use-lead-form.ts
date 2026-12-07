import { OPEN_LEAD_STATUSES, type UpdateLead, updateLeadSchema } from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { discardLeadMutation, type ProcessDetail, updateLeadMutation } from '@/query/prospecting.js';

type OpenStatus = (typeof OPEN_LEAD_STATUSES)[number];
const isOpen = (status: string): status is OpenStatus => (OPEN_LEAD_STATUSES as readonly string[]).includes(status);

// The funnel of one process. A closed lead only takes notes; a discarded one reopens with the status chosen
// (the API refuses a discarded lead without an open status). A field left empty is sent as `null`, which clears it.
// Saving stays on the page; discarding calls `onDiscarded` (the process leaves the list).
export function useLeadForm(process: ProcessDetail, onDiscarded: () => void) {
  const queryClient = useQueryClient();
  const update = useMutation(updateLeadMutation(queryClient));
  const discard = useMutation(discardLeadMutation(queryClient));
  const lead = process.lead;
  const closed = lead?.status === 'closed';
  const form = useForm<UpdateLead>({
    resolver: zodResolver(updateLeadSchema),
    defaultValues: {
      status: lead && isOpen(lead.status) ? lead.status : 'new',
      userId: lead?.user?.id,
      notes: lead?.notes ?? '',
      proposalCents: lead?.proposalCents,
      followUpOn: lead?.followUpOn,
      specialty: lead?.specialty,
      stage: lead?.stage,
    },
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isPending = update.isPending || discard.isPending;

  function onSubmit(values: UpdateLead) {
    if (isPending) return;
    setErrorMessage(null);
    const data: UpdateLead = closed
      ? { notes: values.notes ?? '' }
      : {
          status: values.status,
          userId: values.userId ?? null,
          notes: values.notes ?? '',
          proposalCents: values.proposalCents ?? null,
          followUpOn: values.followUpOn ?? null,
          specialty: values.specialty ?? null,
          stage: values.stage ?? null,
        };
    update.mutate(
      { processNumber: process.processNumber, data },
      {
        onSuccess: () => toast.success(t('saved_successfully')),
        onError: (error) => setErrorMessage(error.message),
      },
    );
  }

  function onDiscard() {
    if (isPending) return;
    setErrorMessage(null);
    discard.mutate(process.processNumber, {
      onSuccess: onDiscarded,
      onError: (error) => setErrorMessage(error.message),
    });
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), onDiscard, isPending, errorMessage, closed };
}
