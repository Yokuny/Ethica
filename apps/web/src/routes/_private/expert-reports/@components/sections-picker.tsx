import type { ReportVariant } from '@fielddesk/contracts';
import { numberSections, sectionFamily, sectionTitle } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { ToggleGroup, ToggleGroupItem } from '@fielddesk/ui/components/toggle-group';
import { cn } from 'cn';
import { Checkbox } from '@/components/checkbox.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { TemplateSectionRecord } from '@/query/report.js';

export type Choices = Record<string, ReportVariant | undefined>;

type SectionsPickerProps = {
  sections: TemplateSectionRecord[];
  choices: Choices;
  onChange: (choices: Choices) => void;
};

// "What should be included" (LAU-02.1): check the sections and pick the "yes" or "no" text.
export function SectionsPicker({ sections, choices, onChange }: SectionsPickerProps) {
  const numbers = numberSections(sections);
  const checked = sections.filter((section) => choices[section.id]).length;
  // A topic takes its subsections along (unchecked or checked); checking also checks the sections above it.
  const toggle = (index: number, id: string, checked: boolean) => {
    const { parents, children } = sectionFamily(sections, index);
    const ids = checked ? [...parents, id, ...children] : [id, ...children];
    onChange({
      ...choices,
      ...Object.fromEntries(ids.map((item) => [item, checked ? (choices[item] ?? 'yes') : undefined])),
    });
  };

  return (
    <section className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid gap-1">
          <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
            {t('what_the_report_contains')}
          </ItemTitle>
          <ItemDescription>{`${checked} ${t('of')} ${sections.length} ${t('sections').toLowerCase()}`}</ItemDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() =>
              onChange(Object.fromEntries(sections.map((section) => [section.id, choices[section.id] ?? 'yes'])))
            }
          >
            {t('select_all')}
          </Button>
          <Button variant="outline" onClick={() => onChange({})}>
            {t('clear_selection')}
          </Button>
        </div>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {sections.map((section, i) => {
          const variant = choices[section.id];
          return (
            <li
              key={section.id}
              className={cn(
                'flex flex-wrap items-center gap-3 py-2',
                section.level > 1 && 'pl-6',
                section.level > 2 && 'pl-12',
              )}
            >
              <Checkbox
                checked={Boolean(variant)}
                onCheckedChange={(checked) => toggle(i, section.id, checked)}
                aria-label={section.title}
                labelClassName="normal-case tracking-normal"
                label={
                  <span className="flex flex-col">
                    <ItemTitle>{`${numbers[i] ? `${numbers[i]}. ` : ''}${sectionTitle(section.title, section.level)}`}</ItemTitle>
                    {section.titleOnly && <ItemDescription>{t('title_only')}</ItemDescription>}
                  </span>
                }
              />
              {variant && !section.titleOnly && (
                <ToggleGroup
                  value={variant}
                  onValueChange={(value) => onChange({ ...choices, [section.id]: value as ReportVariant })}
                  className="ml-auto"
                >
                  <ToggleGroupItem value="yes" tone="success">
                    {t('yes')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="no" tone="neutral">
                    {t('no')}
                  </ToggleGroupItem>
                </ToggleGroup>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
