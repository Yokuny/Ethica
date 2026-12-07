import { OPEN_LEAD_STATUSES, PROSPECT_STAGES, SPECIALTIES } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Form } from '@fielddesk/ui/components/form';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { DefaultFormLayout } from '@/components/default-form-layout.js';
import { DateField, MoneyField, SelectField, TextareaField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { ProcessDetail } from '@/query/prospecting.js';
import { activeUsersQuery } from '@/query/user.js';
import { useLeadForm } from '../@hooks/use-lead-form.js';
import { CloseLeadDialog } from './close-lead-dialog.js';

export const LEAD_FORM_ID = 'lead-form';

// The empty option of a clearable select: picking it empties the field, which is sent as `null`.
const NONE = 'none';
const NONE_ITEM = { value: NONE, label: t('not_informed') };
const STATUS_ITEMS = OPEN_LEAD_STATUSES.map((value) => ({ value, label: t(value) }));
const STAGE_ITEMS = [NONE_ITEM, ...PROSPECT_STAGES.map((value) => ({ value, label: t(value) }))];
const SPECIALTY_ITEMS = [NONE_ITEM, ...SPECIALTIES.map((value) => ({ value, label: t(value) }))];

// `close` = closing the lead creates the service: `prospecting:create` and `expert_cases:create`.
export type LeadPermissions = { close: boolean; delete: boolean };

// The funnel of the process under its reading (AD-312, AD-330): situação, responsável, proposta, retorno,
// especialidade, etapa e anotações, saved by the "Salvar" of the page header and footer. "Descartar" with `delete`
// goes back to the list as it was (tab and filters), or to the list when the page was opened directly; "Fechar"
// asks the client's side and opens the service registration.
export function LeadForm({ process, can }: { process: ProcessDetail; can: LeadPermissions }) {
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { form, onSubmit, onDiscard, isPending, errorMessage, closed } = useLeadForm(process, () =>
    canGoBack ? router.history.back() : navigate({ to: '/prospecting' }),
  );
  const users = useQuery(activeUsersQuery);
  const [closing, setClosing] = useState(false);
  const { control } = form;
  const userItems = [NONE_ITEM, ...(users.data ?? []).map((user) => ({ value: user.id, label: user.name }))];
  const lead = process.lead;
  if (lead?.user && !userItems.some((user) => user.value === lead.user?.id)) {
    userItems.push({ value: lead.user.id, label: lead.user.name });
  }
  const clear = (name: 'userId' | 'specialty' | 'stage') => (value: string) => {
    if (value === NONE) form.setValue(name, null);
  };
  const canDiscard = can.delete && !closed && lead?.status !== 'discarded';
  const canClose = can.close && !closed;

  return (
    <Form {...form}>
      <form id={LEAD_FORM_ID} noValidate onSubmit={onSubmit} className="grid gap-4">
        <DefaultFormLayout
          sections={[
            {
              title: t('edit_lead'),
              fields: [
                <div key="lead" className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField
                      control={control}
                      name="status"
                      label={t('situation')}
                      placeholder={t('select')}
                      items={STATUS_ITEMS}
                      disabled={closed}
                    />
                    <SelectField
                      control={control}
                      name="userId"
                      onValueChange={clear('userId')}
                      label={t('assignee')}
                      placeholder={t('select')}
                      items={userItems}
                      disabled={closed}
                    />
                    <MoneyField
                      control={control}
                      name="proposalCents"
                      label={t('proposal_value')}
                      placeholder={t('example_money')}
                      disabled={closed}
                    />
                    <DateField
                      control={control}
                      name="followUpOn"
                      label={t('follow_up')}
                      placeholder={t('choose_day')}
                      disabled={closed}
                    />
                    <SelectField
                      control={control}
                      name="specialty"
                      onValueChange={clear('specialty')}
                      label={t('specialty')}
                      placeholder={
                        process.specialties.length ? process.specialties.map(t).join(', ') : t('specialty_to_confirm')
                      }
                      items={SPECIALTY_ITEMS}
                      disabled={closed}
                    />
                    <SelectField
                      control={control}
                      name="stage"
                      onValueChange={clear('stage')}
                      label={t('stage')}
                      placeholder={process.stage ? t(process.stage.stage) : t('select')}
                      items={STAGE_ITEMS}
                      disabled={closed}
                    />
                  </div>
                  <TextareaField
                    control={control}
                    name="notes"
                    label={t('notes')}
                    placeholder={t('notes_placeholder')}
                  />
                  {(canDiscard || canClose) && (
                    <div className="flex flex-wrap gap-2">
                      {canDiscard && (
                        <Button type="button" variant="outline" onClick={onDiscard} disabled={isPending}>
                          {t('discard')}
                        </Button>
                      )}
                      {canClose && (
                        <Button type="button" variant="outline" onClick={() => setClosing(true)} disabled={isPending}>
                          {t('close')}
                        </Button>
                      )}
                    </div>
                  )}
                </div>,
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
      {closing && <CloseLeadDialog process={process} onClose={() => setClosing(false)} />}
    </Form>
  );
}
