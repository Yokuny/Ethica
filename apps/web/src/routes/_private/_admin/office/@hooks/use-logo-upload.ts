import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import { resizeLogo } from '@/lib/helpers/resizeLogo.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { setLogoMutation } from '../@query/office.js';

export function useLogoUpload() {
  const queryClient = useQueryClient();
  const mutation = useMutation(setLogoMutation(queryClient));

  function save(png: Blob | null) {
    mutation.mutate(png, {
      onSuccess: () => toast.success(png ? t('logo_updated') : t('logo_removed')),
      onError: (error) => toast.error(error.message),
    });
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Clears the input: picking the same file again still fires the change.
    event.target.value = '';
    if (!file || mutation.isPending) return;
    const png = await resizeLogo(file).catch(() => null);
    if (!png) {
      toast.error(t('invalid_image'));
      return;
    }
    save(png);
  }

  return { handleFile, remove: () => save(null), isPending: mutation.isPending };
}
