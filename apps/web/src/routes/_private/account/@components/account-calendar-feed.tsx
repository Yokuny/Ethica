import { Button } from '@fielddesk/ui/components/button';
import { Input } from '@fielddesk/ui/components/input';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CalendarLinkActions, CalendarUnlinkDialog } from '@/components/calendar-link-actions.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { calendarFeedQuery, generateCalendarFeedMutation, revokeCalendarFeedMutation } from '@/query/account.js';
import { calendarLinkQuery } from '@/query/calendar-link.js';

// GAG-06: the Google Calendar first (when the server has the Google client) and then the iCal link, the way to Outlook
// and Apple. PRZ-03: secret link to subscribe to the agenda and deadlines; it only shows right after it is generated
// and generating again invalidates the previous one.
export function AccountCalendarFeed() {
  const queryClient = useQueryClient();
  const query = useQuery(calendarFeedQuery);
  const google = useQuery(calendarLinkQuery);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const generate = useMutation(generateCalendarFeedMutation(queryClient));
  const revoke = useMutation(revokeCalendarFeedMutation(queryClient));
  const [url, setUrl] = useState<string | null>(null);
  const isPending = generate.isPending || revoke.isPending;
  const onError = (error: Error) => toast.error(error.message);

  if (query.isLoading || !query.data) return <DefaultLoading />;

  function handleCopy() {
    if (!url) return;
    void navigator.clipboard.writeText(url).then(() => toast.success(t('link_copied')));
  }

  const feed = (
    <div className="grid gap-3">
      {url ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Input readOnly value={url} aria-label={t('calendar_link')} className="min-w-64 flex-1" />
            <Button size="field" onClick={handleCopy}>
              {t('copy_link')}
            </Button>
          </div>
          <ItemDescription className="line-clamp-none">{t('calendar_link_shown_once')}</ItemDescription>
        </>
      ) : (
        <ItemDescription className="line-clamp-none">
          {t(query.data.active ? 'calendar_link_active' : 'calendar_link_inactive')}
        </ItemDescription>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={query.data.active ? 'outline' : 'default'}
          disabled={isPending}
          onClick={() => generate.mutate(undefined, { onSuccess: setUrl, onError })}
        >
          {t(query.data.active ? 'generate_new_link' : 'generate_link')}
        </Button>
        {query.data.active && (
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={() => revoke.mutate(undefined, { onSuccess: () => setUrl(null), onError })}
          >
            {t('revoke_link')}
          </Button>
        )}
      </div>
    </div>
  );

  if (!google.data?.available) return feed;
  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <ItemTitle role="heading" aria-level={3}>
          {t('google_calendar')}
        </ItemTitle>
        <CalendarLinkActions variant="section" onUnlink={() => setIsUnlinking(true)} />
      </section>
      <section className="grid gap-3">
        <ItemTitle role="heading" aria-level={3}>
          {t('outlook_and_apple_calendar')}
        </ItemTitle>
        {feed}
      </section>
      {isUnlinking && <CalendarUnlinkDialog onClose={() => setIsUnlinking(false)} />}
    </div>
  );
}
