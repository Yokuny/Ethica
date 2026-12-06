import type { TransactionKind } from '@ethica/contracts';
import { BadgeIndicator } from '@ethica/ui/components/badge';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@ethica/ui/components/select';
import { ToggleGroup, ToggleGroupItem } from '@ethica/ui/components/toggle-group';
import {
  categoryItems,
  KIND_ITEMS,
  KIND_VARIANT,
  STATE_ITEMS,
  STATE_VARIANT,
} from '@/components/transaction-labels.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { TransactionsSearch } from '../@interface/transactions.interface.js';

const ALL = '__all__';

// Quick filters on the table bar itself: kind and state, each a glued bar; every button carries the dot and, pressed,
// the tone of its badge in the table (income green, expense red, overdue red…). The category (AD-346) lists the
// categories of the chosen kind, or both groups; changing the kind drops a category of the other one.
export function TransactionsFilters({
  search,
  onChange,
}: {
  search: TransactionsSearch;
  onChange: (patch: Partial<TransactionsSearch>) => void;
}) {
  const groups = KIND_ITEMS.filter((item) => !search.kind || item.value === search.kind).map((item) => ({
    kind: item.value,
    label: item.label,
    items: categoryItems(item.value),
  }));
  return (
    <>
      <ToggleGroup
        aria-label={t('nature')}
        value={search.kind ?? ALL}
        onValueChange={(value) =>
          onChange({
            kind: value === ALL ? undefined : (value as TransactionsSearch['kind']),
            category:
              value === ALL || categoryItems(value as TransactionKind).some((item) => item.value === search.category)
                ? search.category
                : undefined,
            page: 1,
          })
        }
      >
        <ToggleGroupItem value={ALL}>{t('all')}</ToggleGroupItem>
        {KIND_ITEMS.map((item) => (
          <ToggleGroupItem key={item.value} value={item.value} tone={KIND_VARIANT[item.value]}>
            <BadgeIndicator variant={KIND_VARIANT[item.value]} />
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        aria-label={t('status')}
        value={search.state ?? ALL}
        onValueChange={(value) =>
          onChange({ state: value === ALL ? undefined : (value as TransactionsSearch['state']), page: 1 })
        }
      >
        <ToggleGroupItem value={ALL}>{t('all')}</ToggleGroupItem>
        {STATE_ITEMS.map((item) => (
          <ToggleGroupItem key={item.value} value={item.value} tone={STATE_VARIANT[item.value]}>
            <BadgeIndicator variant={STATE_VARIANT[item.value]} />
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Select
        items={[{ value: ALL, label: t('all_categories') }, ...groups.flatMap((group) => group.items)]}
        value={search.category ?? ALL}
        onValueChange={(value) =>
          onChange({ category: value === ALL ? undefined : (value as TransactionsSearch['category']), page: 1 })
        }
      >
        <SelectTrigger aria-label={t('category')} className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('all_categories')}</SelectItem>
          {groups.map((group) => (
            <SelectGroup key={group.kind}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
