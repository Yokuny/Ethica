import { Form } from '@fielddesk/ui/components/form';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { DefaultFormLayout } from '@/components/default-form-layout.js';
import { TextareaField } from '@/components/form-fields.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CourtDivisionRecord } from '@/query/court-division.js';
import { CourtDivisionFields } from '../../@components/court-division-fields.js';
import { useCourtDivisionForm } from '../../@hooks/use-court-division-form.js';

export const COURT_DIVISION_FORM_ID = 'court-division-form';

// The form under the division's reading (AD-312, AD-331): the shared fields go as suggestions (AD-321) and the
// office's note is saved apart, both by the "Salvar" of the page header and footer.
export function CourtDivisionEditForm({ division }: { division: CourtDivisionRecord }) {
  const { form, onSubmit, errorMessage } = useCourtDivisionForm({
    division,
    onDone: () => toast.success(t('saved_successfully')),
  });
  return (
    <Form {...form}>
      <form id={COURT_DIVISION_FORM_ID} noValidate onSubmit={onSubmit} className="grid gap-4">
        <DefaultFormLayout
          sections={[
            {
              title: t('suggest_change'),
              description: t('court_division_suggestions_description'),
              fields: [<CourtDivisionFields key="fields" form={form} registering={false} />],
            },
            {
              title: t('office_note'),
              fields: [
                <TextareaField
                  key="note"
                  control={form.control}
                  name="note"
                  label={t('office_note')}
                  placeholder={t('court_division_notes_placeholder')}
                />,
              ],
            },
          ]}
        />
        {errorMessage && (
          <ItemDescription role="alert" className="text-destructive line-clamp-none">
            {errorMessage}
          </ItemDescription>
        )}
      </form>
    </Form>
  );
}
