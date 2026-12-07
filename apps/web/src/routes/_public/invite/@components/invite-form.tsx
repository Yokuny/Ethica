import type { AcceptInvite } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@fielddesk/ui/components/form';
import { Input } from '@fielddesk/ui/components/input';
import { ItemDescription } from '@fielddesk/ui/components/item';
import type { UseFormReturn } from 'react-hook-form';
import { PracticeField } from '@/components/practice-field.js';
import { t } from '@/lib/helpers/translate.helper.js';

type InviteFormProps = {
  form: UseFormReturn<AcceptInvite>;
  tenantName: string;
  email: string;
  submitError?: string;
  onSubmit: (data: AcceptInvite) => Promise<void>;
};

export function InviteForm({ form, tenantName, email, submitError, onSubmit }: InviteFormProps) {
  return (
    <>
      <ItemDescription>
        {t('invite_to')}: {tenantName}
      </ItemDescription>
      <ItemDescription>{email}</ItemDescription>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-4 flex flex-col gap-4">
          <ItemDescription className="line-clamp-none">{t('enter_name_to_finish')}</ItemDescription>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('name')}</FormLabel>
                <FormControl>
                  <Input autoComplete="name" placeholder={t('name')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <PracticeField control={form.control} />

          {submitError && <ItemDescription role="alert">{submitError}</ItemDescription>}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t('create_account')}
          </Button>
        </form>
      </Form>
    </>
  );
}
