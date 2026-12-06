import {
  FEEDBACK_IMAGE_LIMIT,
  FEEDBACK_IMAGE_MAX_BYTES,
  FEEDBACK_IMAGE_TYPES,
  type FeedbackInput,
  type FeedbackType,
  feedbackSchema,
} from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { Form } from '@ethica/ui/components/form';
import { ItemDescription, ItemTitle } from '@ethica/ui/components/item';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useTheme } from 'next-themes';
import { type ClipboardEvent, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FormDialog } from '@/components/form-dialog.js';
import { TextareaField } from '@/components/form-fields.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { sendFeedback } from '@/query/feedback.js';

// What opens the dialog: the type picked in the page menu, or the system failure that offered the send.
export type FeedbackDraft = { type: FeedbackType; error?: FeedbackInput['error'] };

const TITLE_KEYS: Record<FeedbackType, string> = { problem: 'report_a_problem', suggestion: 'suggest_improvement' };

type FeedbackImage = NonNullable<FeedbackInput['images']>[number];

const readImage = (file: File): Promise<FeedbackImage> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () =>
      resolve({
        name: file.name || 'imagem.png',
        mime: file.type as FeedbackImage['mime'],
        content: String(reader.result).split(',')[1] ?? '',
      });
    reader.readAsDataURL(file);
  });

// Feedback (AD-354): one dialog for a problem, a suggestion and a system failure. Mounted = open, and it opens empty;
// a send that fails keeps the text and the images here, the only copy there is.
export function FeedbackDialog({ draft, onClose }: { draft: FeedbackDraft; onClose: () => void }) {
  const { theme } = useTheme();
  const input = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string>();
  const form = useForm<FeedbackInput>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      type: draft.type,
      description: '',
      error: draft.error,
      images: [],
      // The screen and the device as they are when the dialog opens.
      context: {
        url: window.location.href.slice(0, 2000),
        userAgent: navigator.userAgent.slice(0, 500),
        screen: `${window.innerWidth}x${window.innerHeight}`,
        theme: theme ?? 'light',
        textSize: document.documentElement.dataset.textSize ?? 'md',
        version: (import.meta.env.VITE_APP_VERSION as string | undefined) ?? 'dev',
      },
    },
  });
  const images = useWatch({ control: form.control, name: 'images' }) ?? [];

  // Each refused image says why; the ones already listed stay.
  async function addImages(files: File[]) {
    setNotice(undefined);
    const next = [...images];
    for (const file of files) {
      if (!(FEEDBACK_IMAGE_TYPES as readonly string[]).includes(file.type)) setNotice(t('unsupported_file_type'));
      else if (file.size > FEEDBACK_IMAGE_MAX_BYTES) setNotice(t('file_too_large'));
      else if (next.length >= FEEDBACK_IMAGE_LIMIT) setNotice(t('image_limit_reached'));
      else next.push(await readImage(file));
    }
    form.setValue('images', next);
  }

  function handlePaste(event: ClipboardEvent) {
    const files = [...event.clipboardData.files].filter((file) => file.type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    void addImages(files);
  }

  async function onSubmit(data: FeedbackInput) {
    setNotice(undefined);
    const response = await sendFeedback(data);
    if (!response.success) return setNotice(response.message || t('action_error'));
    toast.success(t('feedback_sent'));
    onClose();
  }

  return (
    <FormDialog title={t(TITLE_KEYS[draft.type])} description={t('account_and_screen_data_go_along')} onClose={onClose}>
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} onPaste={handlePaste} className="flex flex-col gap-4">
          {draft.error && (
            <div className="flex flex-col gap-1 rounded-md bg-muted p-3">
              <ItemTitle>{t('error_data')}</ItemTitle>
              <ItemDescription className="line-clamp-none">{draft.error.message}</ItemDescription>
              {draft.error.call && (
                <ItemDescription className="line-clamp-none">
                  {[draft.error.call, draft.error.status].filter(Boolean).join(' · ')}
                </ItemDescription>
              )}
            </div>
          )}
          <TextareaField
            control={form.control}
            name="description"
            label={t('description')}
            required={!draft.error}
            placeholder={t(
              draft.error
                ? 'tell_what_you_were_doing_if_you_want'
                : draft.type === 'problem'
                  ? 'what_happened_and_what_you_expected'
                  : 'what_you_would_like_ethica_to_do',
            )}
          />
          <div className="flex flex-col items-start gap-2">
            <ItemTitle>{t('images')}</ItemTitle>
            <ItemDescription className="line-clamp-none">{t('up_to_3_images_hint')}</ItemDescription>
            {images.length > 0 && (
              <ul className="flex flex-wrap gap-3">
                {images.map((image, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the same file can be listed twice; the list only changes by removal
                  <li key={index} className="relative">
                    <img
                      src={`data:${image.mime};base64,${image.content}`}
                      alt={image.name}
                      className="size-20 rounded-md border object-cover"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="absolute -top-2 -right-2 size-6 rounded-full"
                      aria-label={`${t('remove')} ${image.name}`}
                      onClick={() =>
                        form.setValue(
                          'images',
                          images.filter((_, each) => each !== index),
                        )
                      }
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <input
              ref={input}
              type="file"
              multiple
              accept={FEEDBACK_IMAGE_TYPES.join(',')}
              className="hidden"
              aria-label={t('add_image')}
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = '';
                void addImages(files);
              }}
            />
            <Button type="button" variant="outline" onClick={() => input.current?.click()}>
              {t('add_image')}
            </Button>
          </div>
          {notice && (
            <ItemDescription role="alert" className="line-clamp-none text-destructive">
              {notice}
            </ItemDescription>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? t('sending') : t('send')}
            </Button>
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
