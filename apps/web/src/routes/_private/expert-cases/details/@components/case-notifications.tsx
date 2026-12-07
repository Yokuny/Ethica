import { BadgeIndicator } from '@fielddesk/ui/components/badge';
import { Button } from '@fielddesk/ui/components/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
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
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('deadline')}</TableHead>
                <TableHead>{t('due_date')}</TableHead>
                <TableHead>{t('situation')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((deadline) => {
                const alert = deadlineAlert(deadline, today);
                return (
                  <TableRow
                    key={deadline.id}
                    className="cursor-pointer"
                    onClick={() => setPanel({ kind: 'detail', deadline })}
                  >
                    <TableCell>
                      <TableIdentity title={deadline.title} />
                    </TableCell>
                    <TableCell>
                      <TableStack
                        width="fit"
                        description={deadline.filedDate && `${t('filed_on')} ${day(deadline.filedDate)}`}
                      >
                        {day(deadline.dueDate)}
                      </TableStack>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {deadline.kind === 'alert' && <TableStatus variant="secondary">{t('alert')}</TableStatus>}
                        <TableStatus variant={DEADLINE_STATUS_VARIANT[deadline.status]}>
                          {t(deadline.status)}
                        </TableStatus>
                        {alert && (
                          <TableStatus variant={ALERT_VARIANT[alert]}>
                            <BadgeIndicator variant={ALERT_VARIANT[alert]} />
                            {t(alert)}
                          </TableStatus>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataTable>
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
