import { Button } from '@fielddesk/ui/components/button';
import { Form } from '@fielddesk/ui/components/form';
import { TextField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { useOfficeNameForm } from '../@hooks/use-office-name-form.js';

export function OfficeName({ name }: { name: string }) {
  const { form, onSubmit, isPending } = useOfficeNameForm(name);
  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col items-start gap-4">
        <div className="w-full sm:max-w-sm">
          <TextField control={form.control} name="name" label={t('office_name')} placeholder={t('office_name')} />
        </div>
        <Button type="submit" disabled={isPending || !form.formState.isDirty}>
          {t('save')}
        </Button>
      </form>
    </Form>
  );
}
