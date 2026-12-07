import { type TemplateSection, templateSectionSchema } from '@fielddesk/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { saveTemplateSectionMutation, type TemplateSectionRecord } from '@/query/report.js';

// Create or edit a template section (LAU-01.2): with `section` it edits, without it it appends at the end.
export function useTemplateSectionForm({
  templateId,
  section,
  onDone,
}: {
  templateId: string;
  section?: TemplateSectionRecord;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<TemplateSection>({
    resolver: zodResolver(templateSectionSchema),
    defaultValues: {
      title: section?.title ?? '',
      level: section?.level ?? 1,
      titleOnly: section?.titleOnly ?? false,
      pageBreak: section?.pageBreak ?? false,
      unnumbered: section?.unnumbered ?? false,
      yesText: section?.yesText ?? '',
      noText: section?.noText ?? '',
    },
  });
  const mutation = useMutation(saveTemplateSectionMutation(queryClient));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function onSubmit(data: TemplateSection) {
    if (mutation.isPending) return;
    setErrorMessage(null);
    mutation.mutate(
      { id: templateId, sectionId: section?.id, data },
      { onSuccess: onDone, onError: (error) => setErrorMessage(error.message) },
    );
  }

  return { form, onSubmit: form.handleSubmit(onSubmit), isPending: mutation.isPending, errorMessage };
}
