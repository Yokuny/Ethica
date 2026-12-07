import { type CaseProposal, proposalFits } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { notificationText } from '@/components/notification-labels.js';
import { SuggestionActions } from '@/components/suggestions-list.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CaseRecord } from '@/query/case.js';
import { type NotificationRecord, notificationsQuery } from '@/query/notification.js';
import { can, hasAutomationSession, sessionQuery } from '@/query/session.js';

type Target = CaseProposal['target'];

// The pending suggestions of a case that the person may decide (D5) and that still fit the case as it is now
// (SGD-01.6): a suggestion only closes when someone decides it, so one already done by hand is not shown. Without
// the case loaded (the entry page), only the fit check is skipped: a receipt always fits.
export function useCaseSuggestions(caseId?: string, legalCase?: CaseRecord): NotificationRecord[] {
  const session = useQuery(sessionQuery).data;
  const active = Boolean(session && caseId && hasAutomationSession(session));
  const query = useQuery({
    ...notificationsQuery({ caseId: caseId ?? '', kind: ['suggestion'], state: 'open', limit: 100 }),
    enabled: active,
  });
  if (!session || !active) return [];
  return (query.data?.items ?? []).filter(
    (item) =>
      item.proposal &&
      can(session, item.module, 'update') &&
      (!legalCase || proposalFits(legalCase, item.proposal) === 'apply'),
  );
}

export const suggestionsFor = (items: NotificationRecord[], ...targets: Target[]): NotificationRecord[] =>
  items.filter((item) => item.proposal && targets.includes(item.proposal.target));

// The button of the automation's intelligence (SGD-01, AD-318): beside the data a suggestion changes, and in the
// page header with how many there are. The border turns in purple and pink; still for whoever asks for less motion.
// The page answers the click by showing each suggestion in its field (`SuggestionPreview`) and going to the first.
export function SuggestionButton({
  suggestions,
  count = false,
  onClick,
}: {
  suggestions: NotificationRecord[];
  count?: boolean;
  onClick: () => void;
}) {
  if (!suggestions.length) return null;
  return (
    <Button variant="outline" size="sm" className="suggestion-glow" onClick={onClick}>
      <Sparkles />
      {count ? `${suggestions.length} ${t(suggestions.length > 1 ? 'suggestions' : 'suggestion')}` : t('suggestion')}
    </Button>
  );
}

// A suggestion simulated in its field (AD-318): the new value (`children`, in the field's own look) where the data
// is, the current one struck out, where it came from and Reject/Approve. Nothing is saved before Approve (AD-268).
// A suggestion spread over two fields (the filling) shows its decision once (`decide` on the first field only).
// Without a field of its own (receipt, cancelling the deadlines), the new value is what the suggestion says.
export function SuggestionPreview({
  suggestion,
  current,
  decide = true,
  children,
}: {
  suggestion: NotificationRecord;
  current?: ReactNode;
  decide?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      data-suggestion={suggestion.proposal?.target}
      className="suggestion-glow grid min-w-0 scroll-mt-24 gap-2 rounded-lg p-3"
    >
      {children ?? <ItemTitle className="line-clamp-none">{notificationText(suggestion).title}</ItemTitle>}
      {current && (
        <ItemDescription render={<del />} className="line-clamp-none">
          {current}
        </ItemDescription>
      )}
      {decide && (
        <>
          <ItemDescription className="line-clamp-none">
            {`${notificationText(suggestion).description} · ${formatDate(new Date(`${suggestion.date}T12:00:00`))}`}
          </ItemDescription>
          <SuggestionActions suggestion={suggestion} />
        </>
      )}
    </div>
  );
}

// Takes the person to the first suggestion shown in its field (of `target`, from the button beside that data); no
// smooth scroll for whoever asks for less motion.
export const scrollToSuggestion = (target?: Target) =>
  document.querySelector(target ? `[data-suggestion="${target}"]` : '[data-suggestion]')?.scrollIntoView({
    block: 'center',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
