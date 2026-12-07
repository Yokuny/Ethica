import { ItemDescription } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ClipboardList } from 'lucide-react';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Panel } from '@/components/panel.js';
import { apiUrl } from '@/lib/api/client.api.js';
import { formatDateTime } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { caseInspectionsQuery } from '@/query/inspection.js';

// Inspection records of the case (CAM-02.3) and the photo gallery (CAM-03.3).
export function CaseInspections({ caseId }: { caseId: string }) {
  const navigate = useNavigate();
  const query = useQuery(caseInspectionsQuery(caseId));
  const records = query.data ?? [];
  const photos = records.flatMap(({ appointment, inspection }) =>
    inspection.media
      .filter((media) => media.type === 'photo')
      .map((media) => ({ appointmentId: appointment.id, media })),
  );

  return (
    <Panel
      icon={<ClipboardList />}
      title={t('inspections')}
      empty={query.isSuccess && !records.length}
      description={t('inspections_panel_description')}
    >
      {query.isLoading ? (
        <DefaultLoading />
      ) : !records.length ? (
        <DefaultEmptyData title={t('no_inspection_records_yet')} />
      ) : (
        <>
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('inspection')}</TableHead>
                  <TableHead>{t('when')}</TableHead>
                  <TableHead>{t('attendees')}</TableHead>
                  <TableHead>{t('photos')}</TableHead>
                  <TableHead>{t('situation')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map(({ appointment, inspection }) => (
                  <TableRow
                    key={appointment.id}
                    className="cursor-pointer"
                    onClick={() => navigate({ to: '/field/inspections/details', search: { id: appointment.id } })}
                  >
                    <TableCell>
                      <TableIdentity title={appointment.title} />
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{formatDateTime(appointment.start)}</TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{inspection.data.attendees.length}</TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">
                        {inspection.media.filter((media) => media.type === 'photo').length}
                      </TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStatus variant="secondary">{t(appointment.status)}</TableStatus>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
          {photos.length > 0 && (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={t('photos')}>
              {photos.map(({ appointmentId, media }) => (
                <li key={media.id} className="grid gap-1">
                  <img
                    src={apiUrl(`/inspections/${appointmentId}/media/${media.id}`)}
                    alt={media.caption ?? ''}
                    loading="lazy"
                    className="aspect-4/3 w-full rounded-md object-cover"
                  />
                  {media.caption && <ItemDescription>{media.caption}</ItemDescription>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Panel>
  );
}
