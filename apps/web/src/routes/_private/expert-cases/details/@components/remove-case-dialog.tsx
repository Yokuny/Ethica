import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Checkbox } from '@/components/checkbox.js';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { apiUrl } from '@/lib/api/client.api.js';
import { formatDateTime } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CaseRecord } from '@/query/case.js';
import { caseInspectionsQuery } from '@/query/inspection.js';
import { reportsQuery } from '@/query/report.js';

type RemoveCaseDialogProps = {
  legalCase: CaseRecord;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

// AD-340: the whole service folder leaves with it. Before confirming, the expert sees what goes too (attachments,
// reports, inspections with their photos) and says she is aware.
export function RemoveCaseDialog({ legalCase, pending, onConfirm, onClose }: RemoveCaseDialogProps) {
  const [aware, setAware] = useState(false);
  const reports = useQuery(reportsQuery({ caseId: legalCase.id, limit: 20 })).data?.items ?? [];
  const inspections = useQuery(caseInspectionsQuery(legalCase.id)).data ?? [];
  const photos = inspections.flatMap(({ appointment, inspection }) =>
    inspection.media
      .filter((media) => media.type === 'photo')
      .map((media) => ({ appointmentId: appointment.id, media })),
  );
  const groups = [
    { title: t('attachments'), items: legalCase.attachments.map((item) => ({ id: item.id, name: item.name })) },
    { title: t('expert_reports'), items: reports.map((item) => ({ id: item.id, name: item.title })) },
    {
      title: t('inspections'),
      items: inspections.map(({ appointment }) => ({
        id: appointment.id,
        name: `${appointment.title} · ${formatDateTime(appointment.start)}`,
      })),
    },
  ].filter((group) => group.items.length);

  return (
    <ConfirmDialog
      title={t('remove_expert_case_question')}
      description={t('remove_service_related_data')}
      confirmLabel={t('remove')}
      pending={pending}
      disabled={!aware}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      {groups.map((group) => (
        <div key={group.title} className="grid gap-1">
          <ItemTitle>{group.title}</ItemTitle>
          <ul className="grid gap-0.5">
            {group.items.map((item) => (
              <li key={item.id}>
                <ItemDescription>{item.name}</ItemDescription>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {photos.length > 0 && (
        <ul className="grid grid-cols-4 gap-1" aria-label={t('photos')}>
          {photos.map(({ appointmentId, media }) => (
            <li key={media.id}>
              <img
                src={apiUrl(`/inspections/${appointmentId}/media/${media.id}`)}
                alt={media.caption ?? ''}
                loading="lazy"
                className="aspect-4/3 w-full rounded-md object-cover"
              />
            </li>
          ))}
        </ul>
      )}
      <Checkbox
        checked={aware}
        onCheckedChange={(checked) => setAware(Boolean(checked))}
        label={t('remove_service_aware')}
        labelClassName="normal-case tracking-normal"
      />
    </ConfirmDialog>
  );
}
