import { Button } from '@fielddesk/ui/components/button';
import { Form } from '@fielddesk/ui/components/form';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { FormDialog } from '@/components/form-dialog.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { useCourtDivisionForm } from '../@hooks/use-court-division-form.js';
import { CourtDivisionFields } from './court-division-fields.js';

// Registering a division stays in a dialog; a registered one is changed on its page (AD-312).
export function CourtDivisionForm({ onClose }: { onClose: () => void }) {
  const divisionForm = useCourtDivisionForm({ onDone: onClose });
  const { form, onSubmit, isPending, errorMessage } = divisionForm;

  return (
    <FormDialog title={t('new_court_division')} onClose={onClose}>
      <Form {...form}>
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <CourtDivisionFields form={form} registering />
          {errorMessage && (
            <ItemDescription role="alert" className="text-destructive line-clamp-none">
              {errorMessage}
            </ItemDescription>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={isPending}>
              {t('save')}
            </Button>
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
