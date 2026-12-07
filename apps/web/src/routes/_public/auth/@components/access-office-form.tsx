import { Button } from '@fielddesk/ui/components/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@fielddesk/ui/components/form';
import { Input } from '@fielddesk/ui/components/input';
import { ItemDescription } from '@fielddesk/ui/components/item';
import type { UseFormReturn } from 'react-hook-form';
import { PracticeField } from '@/components/practice-field.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { OfficeForm } from '../@interface/auth.interface.js';

type AccessOfficeFormProps = {
  form: UseFormReturn<OfficeForm>;
  email: string;
  errorMessage?: string;
  onSubmit: (data: OfficeForm) => Promise<void>;
};

// ACE-04: e-mail confirmed without an account creates its own office, with the person as admin.
export function AccessOfficeForm({ form, email, errorMessage, onSubmit }: AccessOfficeFormProps) {
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <ItemDescription className="line-clamp-none">
          {email ? `${email} · ${t('create_office_description')}` : t('create_office_description')}
        </ItemDescription>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('your_name')}</FormLabel>
              <FormControl>
                <Input autoComplete="name" placeholder={t('your_name')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="officeName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('office_name')}</FormLabel>
              <FormControl>
                <Input autoComplete="organization" placeholder={t('office_name')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="document"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('cpf_cnpj')}</FormLabel>
              <FormControl>
                <Input inputMode="numeric" placeholder={t('cpf_cnpj')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <PracticeField control={form.control} />

        {errorMessage && <ItemDescription role="alert">{errorMessage}</ItemDescription>}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t('create_office')}
        </Button>
      </form>
    </Form>
  );
}
