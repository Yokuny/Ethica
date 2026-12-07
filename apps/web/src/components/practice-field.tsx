import { PRACTICES, type Practice } from '@fielddesk/contracts';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { SelectField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';

// Practice of the person (AD-322): required in the office signup, the invite acceptance and /account.
// The assistant label is the same `technical_assistant` of the glossary; the others have their own key.
const PRACTICE_KEY: Record<Practice, string> = {
  court_expert: 'practice_court_expert',
  technical_assistant: 'technical_assistant',
  both: 'practice_both',
  none: 'practice_none',
};

export const practiceLabel = (practice: Practice): string => t(PRACTICE_KEY[practice]);

export function PracticeField<T extends FieldValues & { practice?: Practice }>({ control }: { control: Control<T> }) {
  return (
    <SelectField
      control={control}
      name={'practice' as FieldPath<T>}
      label={t('practice')}
      placeholder={t('select')}
      required
      items={PRACTICES.map((value) => ({ value, label: practiceLabel(value) }))}
    />
  );
}
