import { BRAZILIAN_STATES } from '@fielddesk/contracts';
import { COURT_TYPE_ITEMS } from '@/components/case-labels.js';
import { SelectField, TextField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CourtDivisionForm } from '../@hooks/use-court-division-form.js';

const STATE_ITEMS = BRAZILIAN_STATES.map((value) => ({ value, label: value }));

// The shared fields of a division, in the registration dialog and in the division page; court type and state are only
// chosen on registering (AD-321).
export function CourtDivisionFields({ form, registering }: { form: CourtDivisionForm; registering: boolean }) {
  const { control } = form;
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          control={control}
          name="courtType"
          label={t('court_type')}
          placeholder={t('select')}
          items={COURT_TYPE_ITEMS}
          disabled={!registering}
        />
        <TextField control={control} name="court" label={t('court')} placeholder={t('example_court')} />
      </div>
      <TextField
        control={control}
        name="name"
        label={t('court_division')}
        placeholder={t('example_court_division_full')}
      />
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <SelectField
          control={control}
          name="state"
          label={t('state')}
          placeholder={t('select')}
          items={STATE_ITEMS}
          disabled={!registering}
        />
        <TextField control={control} name="city" label={t('city')} placeholder={t('example_judicial_district')} />
      </div>
      <TextField control={control} name="address" label={t('address')} placeholder={t('example_address')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField control={control} name="phones" label={t('phones')} placeholder="(11) 3000-0000" />
        <TextField control={control} name="email" label={t('email')} placeholder={t('example_email')} />
      </div>
      <TextField control={control} name="virtualDesk" label={t('virtual_desk_link')} placeholder="https://" />
    </div>
  );
}
