import { type UpdateOfficeName, updateOfficeNameSchema } from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { renameOfficeMutation } from '../@query/office.js';

export function useOfficeNameForm(name: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation(renameOfficeMutation(queryClient));
  const form = useForm<UpdateOfficeName>({ resolver: zodResolver(updateOfficeNameSchema), defaultValues: { name } });

  function onSubmit(data: UpdateOfficeName) {
    if (mutation.isPending) return;
    mutation.mutate(data, {
      onSuccess: (saved) => {
        form.reset({ name: saved.name });
        toast.success(t('changes_saved'));
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending: mutation.isPending };
}
