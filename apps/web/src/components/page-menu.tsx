import { Button } from '@fielddesk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@fielddesk/ui/components/dropdown-menu';
import { Ellipsis } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { FeedbackDialog, type FeedbackDraft } from '@/components/feedback-dialog.js';
import { t } from '@/lib/helpers/translate.helper.js';

// Page header "…" menu, mounted by `CardHeader` on every signed-in page (AD-357): the secondary actions of the page
// (`children`, as `DropdownMenuItem`) and, always, the two feedback items (AD-354).
export function PageMenu({ children }: { children?: ReactNode }) {
  const [feedback, setFeedback] = useState<FeedbackDraft>();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t('more_actions')} />}>
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-48">
          {children}
          {children && <DropdownMenuSeparator />}
          <DropdownMenuItem onClick={() => setFeedback({ type: 'problem' })}>{t('report_a_problem')}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setFeedback({ type: 'suggestion' })}>
            {t('suggest_improvement')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {feedback && <FeedbackDialog draft={feedback} onClose={() => setFeedback(undefined)} />}
    </>
  );
}
