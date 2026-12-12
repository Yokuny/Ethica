import { Badge } from '@fielddesk/ui/components/badge';
import { Button } from '@fielddesk/ui/components/button';
import { ButtonGroup } from '@fielddesk/ui/components/button-group';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ClipboardList, Mail } from 'lucide-react';
import { AppLink } from '@/components/app-link.js';
import { APPOINTMENT_TYPE_VARIANT } from '@/components/appointment-labels.js';
import { OpenInGoogleCalendar } from '@/components/calendar-link-actions.js';
import { CaseReceipts } from '@/components/case-receipts.js';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { FormDialog } from '@/components/form-dialog.js';
import { Panel, PanelGroup } from '@/components/panel.js';
import { ProductSpecs } from '@/components/product-specs.js';
import { formatDateTime } from '@/lib/helpers/formatDate.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { AppointmentRecord } from '@/query/appointment.js';
import { sendNoticeMutation } from '@/query/inspection.js';
import { useAppointmentActions } from '../@hooks/use-appointment-actions.js';

type AppointmentDetailProps = { appointment: AppointmentRecord; onEdit: () => void; onClose: () => void };

// Appointment read view with the day-to-day actions: complete, cancel, reschedule and remove.
export function AppointmentDetail({ appointment, onEdit, onClose }: AppointmentDetailProps) {
  const { isPending, setStatus, isConfirmingDelete, askDelete, cancelDelete, handleDelete } = useAppointmentActions(
    appointment,
    onClose,
  );
  const scheduled = appointment.status === 'scheduled';
  const queryClient = useQueryClient();
  const notice = useMutation(sendNoticeMutation(queryClient));
  const lastNotice = appointment.notices?.at(-1);

  return (
    <FormDialog title={appointment.title} onClose={onClose}>
      <div className="flex flex-wrap gap-2">
        <Badge variant={APPOINTMENT_TYPE_VARIANT[appointment.type]}>{t(appointment.type)}</Badge>
        <Badge variant="secondary">{t(appointment.status)}</Badge>
        {appointment.origin === 'automatic' && <Badge variant="outline">{t('created_automatically')}</Badge>}
      </div>
      <PanelGroup>
        <Panel title={t('commitment')}>
          <ProductSpecs
            specs={[
              { label: t('starts_at'), value: formatDateTime(appointment.start) },
              { label: t('ends_at'), value: formatDateTime(appointment.end) },
              { label: t('location'), value: appointment.location || '-' },
              {
                label: t('expert_case'),
                value:
                  appointment.caseId && appointment.caseNumber ? (
                    <AppLink to="/expert-cases/details" search={{ id: appointment.caseId }}>
                      {appointment.caseNumber}
                    </AppLink>
                  ) : (
                    '-'
                  ),
              },
              { label: t('notes'), value: appointment.notes || '-' },
              {
                label: t('parties_notified'),
                value: lastNotice ? `${formatDateTime(lastNotice.at)} · ${lastNotice.recipients.join(', ')}` : '-',
              },
            ]}
          />
        </Panel>
      </PanelGroup>
      {appointment.caseId && <CaseReceipts caseId={appointment.caseId} />}
      {/* Field (AD-130, AD-131): inspection record on the phone and notice to the parties by e-mail. */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/field/inspections/details" search={{ id: appointment.id }} />}
        >
          <ClipboardList />
          {t('inspection_record')}
        </Button>
        {appointment.caseId && (
          <Button
            variant="outline"
            disabled={notice.isPending}
            onClick={() =>
              notice.mutate(
                { id: appointment.id },
                { onSuccess: () => toast.success(t('notice_sent')), onError: (error) => toast.error(error.message) },
              )
            }
          >
            <Mail />
            {t('notify_parties')}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="destructive" disabled={isPending} onClick={askDelete}>
          {t('remove')}
        </Button>
        {/* As in the deadline dialog (GAG-05): the outline actions in one group, the primary one apart. */}
        <div className="flex flex-wrap gap-2">
          <ButtonGroup className="flex-wrap">
            <OpenInGoogleCalendar kind="appointment" id={appointment.id} />
            {scheduled && (
              <Button variant="outline" disabled={isPending} onClick={() => setStatus('canceled')}>
                {t('cancel_commitment')}
              </Button>
            )}
            <Button variant="outline" disabled={isPending} onClick={onEdit}>
              {t('edit')}
            </Button>
          </ButtonGroup>
          {scheduled && (
            <Button disabled={isPending} onClick={() => setStatus('done')}>
              {t('mark_as_done')}
            </Button>
          )}
        </div>
      </div>
      {isConfirmingDelete && (
        <ConfirmDialog
          title={t('remove_commitment_question')}
          description={t('action_cannot_be_undone')}
          confirmLabel={t('remove')}
          pending={isPending}
          onConfirm={handleDelete}
          onClose={cancelDelete}
        />
      )}
    </FormDialog>
  );
}
