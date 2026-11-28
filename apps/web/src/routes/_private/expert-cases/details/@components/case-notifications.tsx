import { Badge, BadgeIndicator } from '@ethica/ui/components/badge';
import { Button } from '@ethica/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@ethica/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { NotificationDialog } from '@/components/notification-dialog.js';
import { NotificationForm } from '@/components/notification-form.js';
import { ALERT_VARIANT, DEADLINE_STATUS_VARIANT, deadlineAlert } from '@/components/notification-labels.js';
import { Panel } from '@/components/panel.js';
import { SuggestionPreview } from '@/components/suggestion-button.js';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { caseNotificationsQuery, type DatedNotificationRecord, type NotificationRecord } from '@/query/notification.js';

const day = (value: string) => formatDate(new Date(`${value}T12:00:00`));

type DeadlinePanel =
  | { kind: 'create' }
  | { kind: 'edit'; deadline: DatedNotificationRecord }
  | { kind: 'detail'; deadline: DatedNotificationRecord }
  | null;

// Every deadline and alert (AD-189) of the process (PRZ-01), by due date: pending ones with an overdue/due soon
// alert, filed ones with the delivery date, missed ones in the history.
// A suggestion to cancel the pending ones (AD-279) is simulated at the top once the page reveals it (AD-318).
export function CaseNotifications({
  caseId,
  suggestions = [],
  reveal = 0,
}: {
  caseId: string;
  suggestions?: NotificationRecord[];
  reveal?: number;
}) {
  const query = useQuery(caseNotificationsQuery(caseId));
  const [panel, setPanel] = useState<DeadlinePanel>(null);
  const today = formatDisplayDate(new Date());

  return (
    <Panel
      icon={<CalendarClock />}
      title={t('deadlines')}
      empty={query.isSuccess && !query.data.length}
      reveal={suggestions.length ? reveal : 0}
      actions={
        <Button variant="outline" onClick={() => setPanel({ kind: 'create' })}>
          {t('add_deadline')}
        </Button>
      }
    >
      {reveal > 0 && suggestions.map((suggestion) => <SuggestionPreview key={suggestion.id} suggestion={suggestion} />)}
      {query.isLoading ? (
        <DefaultLoading />
      ) : !query.data?.length ? (
        <DefaultEmptyData title={t('no_deadlines_yet')} />
      ) : (
        <ItemGroup>
          {query.data.map((deadline) => {
            const alert = deadlineAlert(deadline, today);
            return (
              <li key={deadline.id}>
                <Item render={<button type="button" onClick={() => setPanel({ kind: 'detail', deadline })} />}>
                  <ItemMedia variant="icon">
                    <CalendarClock />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{deadline.title}</ItemTitle>
                    <ItemDescription>
                      {[
                        `${t('due_on')} ${day(deadline.dueDate)}`,
                        deadline.filedDate && `${t('filed_on')} ${day(deadline.filedDate)}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="flex-wrap">
                    {deadline.kind === 'alert' && <Badge variant="secondary">{t('alert')}</Badge>}
                    <Badge variant={DEADLINE_STATUS_VARIANT[deadline.status]}>{t(deadline.status)}</Badge>
                    {alert && (
                      <Badge variant={ALERT_VARIANT[alert]}>
                        <BadgeIndicator variant={ALERT_VARIANT[alert]} />
                        {t(alert)}
                      </Badge>
                    )}
                  </ItemActions>
                </Item>
              </li>
            );
          })}
        </ItemGroup>
      )}
      {panel?.kind === 'create' && <NotificationForm caseId={caseId} onClose={() => setPanel(null)} />}
      {panel?.kind === 'edit' && (
        <NotificationForm caseId={caseId} deadline={panel.deadline} onClose={() => setPanel(null)} />
      )}
      {panel?.kind === 'detail' && (
        <NotificationDialog
          deadline={panel.deadline}
          onClose={() => setPanel(null)}
          onEdit={() => setPanel({ kind: 'edit', deadline: panel.deadline })}
        />
      )}
    </Panel>
  );
}
