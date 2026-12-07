import { type CreateCase, createCaseSchema, validContractor, validNominationDate } from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { createCaseMutation } from '@/query/case.js';
import { closeLeadMutation, leadPrefillQuery } from '@/query/prospecting.js';
import { useCaseAttachments } from '../../@hooks/use-case-attachments.js';
import type { CaseFormValues } from '../../@interface/cases.interface.js';
import { DEFAULT_VALUES } from '../@consts/default-values.js';
import type { CaseAddSearch } from '../@interface/add.interface.js';
import { leadValues } from '../@utils/lead-values.js';

export function useCaseForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // "Fechar" of the Prospecção: the lead's process fills the form once, and saving closes the lead.
  // "Cadastrar serviço" (Para perito): process, court, court type, service type and nomination day start the form.
  // A lead without the side that hired the assistant is not a "Fechar": the add is the normal one.
  const { lead: leadParam, client, ...initial } = useSearch({ strict: false }) as CaseAddSearch;
  const lead = client ? leadParam : undefined;
  const prefill = useQuery({ ...leadPrefillQuery(lead ?? ''), enabled: Boolean(lead) });
  const closeLead = useMutation(closeLeadMutation(queryClient));
  const filled = useRef(false);
  // The fields are the same as in editing (+ report deadline); the validation is the creation one.
  const form = useForm<CaseFormValues>({
    resolver: zodResolver(
      createCaseSchema
        .refine(validContractor, { message: t('contractor_name_required'), path: ['contractor', 'name'] })
        .refine(validNominationDate, { message: t('nomination_date_required'), path: ['nominationDate'] }),
    ) as unknown as Resolver<CaseFormValues>,
    defaultValues: lead
      ? DEFAULT_VALUES
      : {
          ...DEFAULT_VALUES,
          ...Object.fromEntries(Object.entries(initial).filter(([, value]) => value !== undefined)),
        },
  });
  const mutation = useMutation(createCaseMutation(queryClient));
  const attachments = useCaseAttachments();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isPending = mutation.isPending || attachments.isUploading || closeLead.isPending || prefill.isLoading;

  function onSubmit(data: CaseFormValues) {
    if (isPending) return;
    setErrorMessage(null);
    mutation.mutate(data as CreateCase, {
      onSuccess: async (created) => {
        await attachments.upload(created.id);
        if (lead && client) {
          await closeLead
            .mutateAsync({ processNumber: lead, data: { caseId: created.id, client } })
            .catch(() => toast.error(t('saved_but_not_linked')));
        }
        navigate({ to: '/expert-cases/details', search: { id: created.id } });
      },
      onError: (error: Error) => setErrorMessage(error.message),
    });
  }

  useEffect(() => {
    if (!prefill.data || filled.current) return;
    filled.current = true;
    form.reset(leadValues(prefill.data, client));
  }, [prefill.data, client, form]);

  return {
    form,
    onSubmit: form.handleSubmit(onSubmit),
    isPending,
    errorMessage: errorMessage ?? prefill.error?.message ?? null,
    attachments,
    leadFilled: Boolean(prefill.data),
    leadLoading: prefill.isLoading,
  };
}
