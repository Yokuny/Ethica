import { Button } from '@fielddesk/ui/components/button';
import { useQueryClient } from '@tanstack/react-query';
import { type ErrorComponentProps, SearchParamError, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { FeedbackDialog } from '@/components/feedback-dialog.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { sessionQuery } from '@/query/session.js';

// A link with a search the route refuses: the router keeps the Zod error as `cause`; the dialog shows (and the e-mail
// takes) which fields, not the raw issues JSON. The address itself already goes in the feedback context.
function invalidLinkMessage(error: SearchParamError) {
  const issues = (error.cause as { issues?: { path?: PropertyKey[] }[] } | undefined)?.issues;
  const paths = [...new Set(issues?.map((issue) => issue.path?.map(String).join('.')).filter(Boolean))];
  if (!paths.length) return t('invalid_link');
  return `${t('invalid_link')} ${t(paths.length > 1 ? 'fields' : 'field')}: ${paths.join(', ')}`;
}

// What shows in place of a page that broke (router `defaultErrorComponent`, AD-354): try again and, for who is signed
// in, send the error to the Field Desk. The session is read from the cache, never asked again here.
export function ErrorScreen({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const signedIn = Boolean(useQueryClient().getQueryData(sessionQuery.queryKey));
  const [sending, setSending] = useState(false);
  const message = (
    error instanceof SearchParamError
      ? invalidLinkMessage(error)
      : error instanceof Error
        ? error.message
        : String(error)
  ).slice(0, 500);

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
