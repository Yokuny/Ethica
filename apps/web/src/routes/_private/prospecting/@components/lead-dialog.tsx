import { OPEN_LEAD_STATUSES, PROSPECT_STAGES, SPECIALTIES } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { Form } from '@ethica/ui/components/form';
import { ItemDescription } from '@ethica/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { AppLink } from '@/components/app-link.js';
import { FormDialog } from '@/components/form-dialog.js';
import { DateField, MoneyField, SelectField, TextareaField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { AssistanceItem } from '@/query/prospecting.js';
import { activeUsersQuery } from '@/query/user.js';
import { useLeadForm } from '../@hooks/use-lead-form.js';
import { CloseLeadDialog } from './close-lead-dialog.js';

const STATUS_ITEMS = OPEN_LEAD_STATUSES.map((value) => ({ value, label: t(value) }));
const STAGE_ITEMS = PROSPECT_STAGES.map((value) => ({ value, label: t(value) }));
const SPECIALTY_ITEMS = SPECIALTIES.map((value) => ({ value, label: t(value) }));

export type LeadPermissions = { update: boolean; create: boolean; delete: boolean };

// The funnel of a process (situação, responsável, anotações, proposta, retorno, especialidade e etapa do escritório);
// "Descartar" with `delete`, "Fechar" with `create` (AD-137).
export function LeadDialog({
  item,
  can,
  onClose,
}: {
  item: AssistanceItem;
  can: LeadPermissions;
  onClose: () => void;
}) {
  const { form, onSubmit, onDiscard, isPending, errorMessage, closed } = useLeadForm(item, onClose);
  const users = useQuery({ ...activeUsersQuery, enabled: can.update });
  const [closing, setClosing] = useState(false);
  const { control } = form;
  const locked = !can.update || closed;
  const userItems = (users.data ?? []).map((user) => ({ value: user.id, label: user.name }));
  if (item.lead?.user && !userItems.some((user) => user.value === item.lead?.user?.id)) {
    userItems.push({ value: item.lead.user.id, label: item.lead.user.name });
  }

  if (closing) return <CloseLeadDialog item={item} onClose={() => setClosing(false)} />;

  return (
    <FormDialog
      title={item.processNumber}
      description={`${item.court} · ${item.division.name}`}
      size="md"
      onClose={onClose}
    >
      <Form {...form}>
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          {closed && item.lead?.caseId && (
            <AppLink to="/expert-cases/details" search={{ id: item.lead.caseId }}>
              {t('open_expert_case')}
            </AppLink>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              control={control}
              name="status"
              label={t('situation')}
              placeholder={t('select')}
              items={STATUS_ITEMS}
              disabled={locked}
            />
            <SelectField
              control={control}
              name="userId"
              label={t('assignee')}
              placeholder={t('select')}
              items={userItems}
              disabled={locked}
            />
            <MoneyField
              control={control}
              name="proposalCents"
              label={t('proposal_value')}
              placeholder={t('example_money')}
              disabled={locked}
            />
            <DateField
              control={control}
              name="followUpOn"
              label={t('follow_up')}
              placeholder={t('choose_day')}
              disabled={locked}
            />
            <SelectField
              control={control}
              name="specialty"
              label={t('specialty')}
              placeholder={item.specialties.length ? item.specialties.map(t).join(', ') : t('specialty_to_confirm')}
              items={SPECIALTY_ITEMS}
              disabled={locked}
            />
            <SelectField
              control={control}
              name="stage"
              label={t('stage')}
              placeholder={t(item.stage.stage)}
              items={STAGE_ITEMS}
              disabled={locked}
            />
          </div>
          <TextareaField
            control={control}
            name="notes"
            label={t('notes')}
            placeholder={t('notes_placeholder')}
            disabled={!can.update}
          />
          {errorMessage && (
            <ItemDescription role="alert" className="text-destructive line-clamp-none">
              {errorMessage}
            </ItemDescription>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {can.delete && !closed && item.lead?.status !== 'discarded' && (
              <Button type="button" variant="outline" className="me-auto" onClick={onDiscard} disabled={isPending}>
                {t('discard')}
              </Button>
            )}
            {can.create && !closed && (
              <Button type="button" variant="outline" onClick={() => setClosing(true)} disabled={isPending}>
                {t('close')}
              </Button>
            )}
            {can.update && (
              <Button type="submit" disabled={isPending}>
                {t('save')}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
