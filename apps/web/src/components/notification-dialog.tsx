import { Badge, BadgeIndicator } from '@fielddesk/ui/components/badge';
import { Button } from '@fielddesk/ui/components/button';
import { ButtonGroup } from '@fielddesk/ui/components/button-group';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { AppLink } from '@/components/app-link.js';
import { OpenInGoogleCalendar } from '@/components/calendar-link-actions.js';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { DatePicker } from '@/components/date-picker.js';
import { FormDialog } from '@/components/form-dialog.js';
import { ALERT_VARIANT, DEADLINE_STATUS_VARIANT, deadlineAlert } from '@/components/notification-labels.js';
import { ProductSpecs } from '@/components/product-specs.js';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import {
  type DatedNotificationRecord,
  deleteNotificationMutation,
  updateNotificationMutation,
} from '@/query/notification.js';
import { can, sessionQuery } from '@/query/session.js';

const day = (value?: string) => (value ? formatDate(new Date(`${value}T12:00:00`)) : '-');

type NotificationDialogProps = {
  deadline: DatedNotificationRecord;
  onClose: () => void;
  // Only the case detail edits title/due date; the agenda opens the case.
  onEdit?: () => void;
  // Extra block below the read view (the agenda shows the case receipts).
  children?: ReactNode;
};

// Read view of a deadline or alert with the day-to-day actions (AD-109): file with the delivery
// date, mark missed, cancel, reopen, postpone and remove; an alert is concluded or canceled (AD-189, AD-263).
// Used by the case, by the Central and by the agenda.
export function NotificationDialog({ deadline, onClose, onEdit, children }: NotificationDialogProps) {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery).data;
  const updateMutation = useMutation(updateNotificationMutation(queryClient));
  const deleteMutation = useMutation(deleteNotificationMutation(queryClient));
  const today = formatDisplayDate(new Date());
  const [filedDate, setFiledDate] = useState(today);
  const [newDueDate, setNewDueDate] = useState<string>();
  const [isPostponing, setIsPostponing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const isPending = updateMutation.isPending || deleteMutation.isPending;
  const alert = deadlineAlert(deadline, today);
  const isAlert = deadline.kind === 'alert';
  const canPostpone = deadline.status === 'pending' && Boolean(session && can(session, 'expert_cases', 'update'));
  const onError = (error: Error) => toast.error(error.message);

  function setStatus(data: Parameters<typeof updateMutation.mutate>[0]['data']) {
    updateMutation.mutate({ id: deadline.id, data }, { onSuccess: onClose, onError });
  }

  function handleDelete() {
    deleteMutation.mutate({ id: deadline.id }, { onSuccess: onClose, onError });
  }

  return (
    <FormDialog title={deadline.title} onClose={onClose}>
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{t(deadline.kind)}</Badge>
        <Badge variant={DEADLINE_STATUS_VARIANT[deadline.status]}>{t(deadline.status)}</Badge>
        {alert && (
          <Badge variant={ALERT_VARIANT[alert]}>
            <BadgeIndicator variant={ALERT_VARIANT[alert]} />
            {t(alert)}
          </Badge>
        )}
      </div>
      {/* Open rows, like the party contact: the dialog has a single block, nothing to collapse. */}
      <ProductSpecs
        specs={[
          { label: t('due_date'), value: day(deadline.dueDate) },
          ...(isAlert ? [] : [{ label: t('filed_on'), value: day(deadline.filedDate) }]),
          {
            label: t('expert_case'),
            value: deadline.caseNumber ? (
              <AppLink to="/expert-cases/details" search={{ id: deadline.caseId }}>
                {deadline.caseNumber}
              </AppLink>
            ) : (
              '-'
            ),
          },
          { label: t('notes'), value: deadline.notes || '-' },
        ]}
      />
      {children}
      {deadline.status === 'pending' && !isAlert && (
        <div className="grid gap-2">
          <ItemDescription className="line-clamp-none">{t('filing_date')}</ItemDescription>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-48 flex-1">
              <DatePicker
                value={filedDate}
                onChange={(value) => setFiledDate(value ?? '')}
                placeholder={t('choose_day')}
              />
            </div>
            <Button
              size="field"
              disabled={isPending || !filedDate}
              onClick={() => setStatus({ status: 'filed', filedDate })}
            >
              {t('register_filing')}
            </Button>
          </div>
        </div>
      )}
      {isPostponing && (
        <div className="grid gap-2">
          <ItemDescription className="line-clamp-none">{t('new_due_date')}</ItemDescription>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-48 flex-1">
              <DatePicker value={newDueDate} onChange={setNewDueDate} placeholder={t('choose_day')} />
            </div>
            <Button
              size="field"
              disabled={isPending || !newDueDate || newDueDate <= deadline.dueDate}
              onClick={() => setStatus({ dueDate: newDueDate })}
            >
              {t('postpone')}
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="destructive" disabled={isPending} onClick={() => setIsConfirmingDelete(true)}>
          {t('remove')}
        </Button>
        {/* The outline actions in one group, as in the field list; the alert's "Concluir" is the primary one, apart. */}
        <div className="flex flex-wrap gap-2">
          <ButtonGroup className="flex-wrap">
            {!isAlert && <OpenInGoogleCalendar kind="deadline" id={deadline.id} />}
            {canPostpone && !isPostponing && (
              <Button variant="outline" disabled={isPending} onClick={() => setIsPostponing(true)}>
                {t('postpone')}
              </Button>
            )}
            {/* Canceled: the case ended (agreement, dismissal) or it no longer applies (AD-263). */}
            {deadline.status === 'pending' && (
              <Button variant="outline" disabled={isPending} onClick={() => setStatus({ status: 'canceled' })}>
                {t('mark_as_canceled')}
              </Button>
            )}
            {deadline.status === 'pending' && !isAlert && (
              <Button variant="outline" disabled={isPending} onClick={() => setStatus({ status: 'missed' })}>
                {t('mark_as_missed')}
              </Button>
            )}
            {deadline.status !== 'pending' && (
              <Button variant="outline" disabled={isPending} onClick={() => setStatus({ status: 'pending' })}>
                {t('reopen')}
              </Button>
            )}
            {onEdit && (
              <Button variant="outline" disabled={isPending} onClick={onEdit}>
                {t('edit')}
              </Button>
            )}
          </ButtonGroup>
          {deadline.status === 'pending' && isAlert && (
            <Button disabled={isPending} onClick={() => setStatus({ status: 'done' })}>
              {t('mark_as_done')}
            </Button>
          )}
        </div>
      </div>
      {isConfirmingDelete && (
        <ConfirmDialog
          title={t(isAlert ? 'remove_alert_question' : 'remove_deadline_question')}
          description={t('action_cannot_be_undone')}
          confirmLabel={t('remove')}
          pending={deleteMutation.isPending}
          onConfirm={handleDelete}
          onClose={() => setIsConfirmingDelete(false)}
        />
      )}
    </FormDialog>
  );
}
