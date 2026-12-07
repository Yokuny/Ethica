import { Button } from '@fielddesk/ui/components/button';
import { useQueryClient } from '@tanstack/react-query';
import { type ErrorComponentProps, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { FeedbackDialog } from '@/components/feedback-dialog.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { sessionQuery } from '@/query/session.js';

// What shows in place of a page that broke (router `defaultErrorComponent`, AD-354): try again and, for who is signed
// in, send the error to the Field Desk. The session is read from the cache, never asked again here.
export function ErrorScreen({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const signedIn = Boolean(useQueryClient().getQueryData(sessionQuery.queryKey));
  const [sending, setSending] = useState(false);
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 500);

  return (
    <div role="alert" className="flex min-h-[60dvh] items-center px-4">
      <DefaultEmptyData
        title={t('page_could_not_be_shown')}
        description={t('something_went_wrong_try_again')}
        action={
          <>
            <Button
              onClick={() => {
                reset();
                void router.invalidate();
              }}
            >
              {t('try_again')}
            </Button>
            {signedIn && (
              <Button variant="outline" onClick={() => setSending(true)}>
                {t('send_this_error')}
              </Button>
            )}
          </>
        }
      />
      {sending && <FeedbackDialog draft={{ type: 'problem', error: { message } }} onClose={() => setSending(false)} />}
    </div>
  );
}
