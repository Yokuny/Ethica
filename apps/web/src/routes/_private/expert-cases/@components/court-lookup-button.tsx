import { isTrackedNumber } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Popover, PopoverContent, PopoverTrigger } from '@fielddesk/ui/components/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@fielddesk/ui/components/tooltip';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LoaderCircle, Search } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import { PlanOffer } from '@/components/plan-offer.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { lookupCourtProcess } from '@/query/automation.js';
import { hasAutomationSession, sessionQuery } from '@/query/session.js';
import type { CaseFormValues } from '../@interface/cases.interface.js';

const FILLED = ['courtType', 'court', 'division', 'docketingDate', 'subject'] as const;

// "Buscar no tribunal" (SGD-06), beside the process number of `add` and `details`: what the court knows fills only
// the empty fields, for the person to check before saving. Without the module, the offer (AD-276).
export function CourtLookupButton() {
  const session = useQuery(sessionQuery).data;
  const { control, getValues, setValue } = useFormContext<CaseFormValues>();
  const processNumber = useWatch({ control, name: 'processNumber' });
  const mutation = useMutation({ mutationFn: lookupCourtProcess });
  const ready = Boolean(processNumber && isTrackedNumber(processNumber));

  if (session && !hasAutomationSession(session)) {
    return (
      <Popover>
        <PopoverTrigger
          render={
            <Button type="button" variant="outline" size="field" disabled={!ready} aria-label={t('search_in_court')}>
              <Search />
            </Button>
          }
        />
        <PopoverContent align="start" className="w-96 max-w-[calc(100vw-2rem)]">
          <PlanOffer module="automation" />
        </PopoverContent>
      </Popover>
    );
  }

  const search = () =>
    mutation.mutate(processNumber as string, {
      onSuccess: (found) => {
        const empty = FILLED.filter((name) => found[name] && !getValues(name));
        for (const name of empty) setValue(name, found[name], { shouldDirty: true, shouldValidate: true });
        if (empty.length) toast.success(t('court_filled_review_before_saving'));
        else toast.info(t('court_nothing_to_fill'));
      },
      onError: (error: Error) => toast.error(error.message),
    });

  const label = mutation.isPending ? t('searching_in_court') : t('search_in_court');
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="field"
            aria-label={label}
            disabled={!ready || mutation.isPending}
            onClick={search}
          />
        }
      >
        {mutation.isPending ? <LoaderCircle className="animate-spin" /> : <Search />}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
