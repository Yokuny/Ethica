import { BadgeIndicator } from '@fielddesk/ui/components/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@fielddesk/ui/components/tooltip';
import { t } from '@/lib/helpers/translate.helper.js';

// The office already has `count` services with this party or lawyer, on any side (AD-343): a dot next to the name,
// the details in the tooltip, for the expert to weigh the impartiality. Nothing when they never worked together.
export function WorkedTogether({ count }: { count: number }) {
  if (!count) return null;
  const details = `${t('worked_together_before')} (${count})`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span />}
        aria-label={`${t('possible_impediment')} · ${details}`}
        className="inline-flex cursor-default"
      >
        <BadgeIndicator variant="warning" />
      </TooltipTrigger>
      <TooltipContent>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium">{t('possible_impediment')}</span>
          <span>{details}</span>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
