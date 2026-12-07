import { Button } from '@fielddesk/ui/components/button';
import { Form } from '@fielddesk/ui/components/form';
import { PracticeField } from '@/components/practice-field.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { AccountView } from '@/query/account.js';
import { useProfileForm } from '../@hooks/use-profile-form.js';

// Practice in its own step (AD-322); it saves through the profile, the other fields go unchanged.
export function AccountPracticeForm({ profile }: { profile: AccountView }) {
  const { form, onSubmit, isPending } = useProfileForm(profile);
  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col items-start gap-4">
        <div className="w-full sm:max-w-sm">
          <PracticeField control={form.control} />
        </div>
        <Button type="submit" disabled={isPending || !form.formState.isDirty}>
          {t('save')}
        </Button>
      </form>
    </Form>
  );
}
