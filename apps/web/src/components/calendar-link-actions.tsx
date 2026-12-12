import type { CalendarEventKind } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@fielddesk/ui/components/dropdown-menu';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, TriangleAlert } from 'lucide-react';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { formatDateTime } from '@/lib/helpers/formatDate.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import {
  calendarEventUrlQuery,
  calendarLinkQuery,
  requestCalendarLinkMutation,
  unlinkCalendarMutation,
} from '@/query/calendar-link.js';

// Asks the URL of the Google consent screen and goes there; Google brings the person back to /agenda/google.
function useLinkGoogleCalendar() {
  const request = useMutation(requestCalendarLinkMutation);
  return {
    isPending: request.isPending,
    link: () =>
      request.mutate(undefined, {
        onSuccess: (url) => window.location.assign(url),
        onError: (error) => toast.error(error.message),
      }),
  };
}

type CalendarLinkActionsProps = {
  // `section` in /account; `menu` as items of the "…" menu of /agenda.
  variant: 'section' | 'menu';
  // The confirmation lives outside the "…" menu, which unmounts when an item is clicked: the parent mounts
  // <CalendarUnlinkDialog>.
  onUnlink: () => void;
};

// GAG-01, GAG-04: link the Google Calendar, or the linked account with the last sync and unlink. Nothing shows up
// while the state loads, fails or the server has no Google client (`available` false).
export function CalendarLinkActions({ variant, onUnlink }: CalendarLinkActionsProps) {
  const { data } = useQuery(calendarLinkQuery);
  const google = useLinkGoogleCalendar();
  if (!data?.available) return null;
  const link = data.link;
  const sync = link
    ? [link.lastSyncAt && `${t('last_sync')}: ${formatDateTime(link.lastSyncAt)}`, link.pending && t('sync_pending')]
        .filter(Boolean)
        .join(' · ')
    : '';

  if (variant === 'menu') {
    return (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('google_calendar')}</DropdownMenuLabel>
          {link && (
            <DropdownMenuLabel className="flex flex-col">
              <ItemDescription className="text-xs">{link.googleEmail}</ItemDescription>
              {sync && <ItemDescription className="text-xs">{sync}</ItemDescription>}
            </DropdownMenuLabel>
          )}
          {(!link || link.status === 'disconnected') && (
            <DropdownMenuItem disabled={google.isPending} onClick={google.link}>
              {t(link ? 'link_again' : 'link_google_calendar')}
            </DropdownMenuItem>
          )}
          {link && <DropdownMenuItem onClick={onUnlink}>{t('unlink_google_calendar')}</DropdownMenuItem>}
        </DropdownMenuGroup>
      </>
    );
  }

  return (
    <div className="grid gap-3">
      <CalendarLinkDisconnected />
      {link ? (
        <div className="grid gap-1">
          <ItemTitle>{link.googleEmail}</ItemTitle>
          {sync && <ItemDescription className="line-clamp-none">{sync}</ItemDescription>}
        </div>
      ) : (
        <ItemDescription className="line-clamp-none">{t('google_calendar_description')}</ItemDescription>
      )}
      <div className="flex flex-wrap gap-2">
        {link ? (
          <Button variant="outline" onClick={onUnlink}>
            {t('unlink_google_calendar')}
          </Button>
        ) : (
          <Button disabled={google.isPending} onClick={google.link}>
            {t('link_google_calendar')}
          </Button>
        )}
      </div>
    </div>
  );
}

// AD-375: Google took the permission back or the calendar was deleted there; a band with "Vincular de novo".
export function CalendarLinkDisconnected() {
  const { data } = useQuery(calendarLinkQuery);
  const google = useLinkGoogleCalendar();
  if (!data?.available || data.link?.status !== 'disconnected') return null;
  return (
    <Item variant="muted" role="alert">
      <TriangleAlert aria-hidden="true" className="size-4" />
      <ItemContent>
        <ItemDescription className="line-clamp-none">{t('google_calendar_disconnected')}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="outline" disabled={google.isPending} onClick={google.link}>
          {t('link_again')}
        </Button>
      </ItemActions>
    </Item>
  );
}

// The "Field Desk" calendar goes away from Google; the worker removes it and revokes the permission.
export function CalendarUnlinkDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const unlink = useMutation(unlinkCalendarMutation(queryClient));
  return (
    <ConfirmDialog
      title={t('unlink_google_calendar_question')}
      description={t('unlink_google_calendar_description')}
      confirmLabel={t('unlink_google_calendar')}
      pending={unlink.isPending}
      onConfirm={() => unlink.mutate(undefined, { onSuccess: onClose, onError: (error) => toast.error(error.message) })}
      onClose={onClose}
    />
  );
}

// GAG-05 AC-02: only with an active link and once the event was sent (the API returns its URL).
export function OpenInGoogleCalendar({ kind, id }: { kind: CalendarEventKind; id: string }) {
  const { data: state } = useQuery(calendarLinkQuery);
  const active = state?.link?.status === 'active';
  const { data: url } = useQuery({ ...calendarEventUrlQuery(kind, id), enabled: active });
  if (!active || !url) return null;
  return (
    <Button variant="outline" nativeButton={false} render={<a href={url} target="_blank" rel="noreferrer" />}>
      {t('open_in_google_calendar')}
      <ArrowUpRight />
    </Button>
  );
}
