import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardContent, CardHeader } from '@/components/page-card.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { completeCalendarLinkMutation, requestCalendarLinkMutation } from '@/query/calendar-link.js';

// What Google puts in the URL on the way back; anything that is not text counts as missing.
type GoogleReturnSearch = { code?: string; state?: string; error?: string };
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

// GAG-01 AC-03: return of the Google consent screen. The code is exchanged only once, so the ref keeps the strict
// mode double effect from sending it twice, and a success takes the used code out of the URL (and the history), so a
// reload does not send it again. Ends linked, permission refused or error.
export function AgendaGooglePage() {
  const { code, state, error } = useSearch({ strict: false }) as GoogleReturnSearch;
  const queryClient = useQueryClient();
  const { mutate: complete, ...completion } = useMutation(completeCalendarLinkMutation(queryClient));
  const request = useMutation(requestCalendarLinkMutation);
  const navigate = useNavigate();
  const started = useRef(false);
  const missing = !error && (!code || !state);

  function handleRetry() {
    request.mutate(undefined, {
      onSuccess: (url) => window.location.assign(url),
      onError: (failure) => toast.error(failure.message),
    });
  }

  useEffect(() => {
    if (started.current || error || !code || !state) return;
    started.current = true;
    complete({ code, state }, { onSuccess: () => navigate({ to: '/agenda/google', search: {}, replace: true }) });
  }, [code, state, error, complete, navigate]);

  const retry = (
    <Button disabled={request.isPending} onClick={handleRetry}>
      {t('try_again')}
    </Button>
  );

  return (
    <Card asPage>
      <CardHeader title={t('google_calendar')} />
      <CardContent>
        {completion.isSuccess ? (
          <DefaultEmptyData
            title={t('google_calendar_linked')}
            description={completion.data.link?.googleEmail}
            action={
              <Button nativeButton={false} render={<Link to="/agenda" />}>
                {t('open_agenda')}
              </Button>
            }
          />
        ) : error === 'access_denied' ? (
          <DefaultEmptyData title={t('permission_denied')} action={retry} />
        ) : error || missing || completion.isError ? (
          <div role="alert">
            <DefaultEmptyData
              title={completion.error?.message ?? t(error ? 'calendar_link_failed' : 'calendar_link_state_invalid')}
              action={retry}
            />
          </div>
        ) : (
          <div role="status" className="grid gap-3">
            <DefaultLoading />
            <ItemDescription className="line-clamp-none text-center">{t('linking')}</ItemDescription>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/agenda/google/')({
  component: AgendaGooglePage,
  staticData: { title: t('google_calendar') },
  validateSearch: (search: Record<string, unknown>): GoogleReturnSearch => ({
    code: text(search.code),
    state: text(search.state),
    error: text(search.error),
  }),
});
