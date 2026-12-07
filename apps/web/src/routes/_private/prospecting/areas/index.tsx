import { SPECIALTIES } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { DataTable, TableIdentity, TableRowAction, TableRowActions, TableStack } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { deleteProspectAreaMutation, type ProspectAreaRecord, prospectAreasQuery } from '@/query/prospecting.js';
import { can, sessionQuery } from '@/query/session.js';
import { AreaInvitation } from '../@components/area-invitation.js';
import { AreaForm } from './@components/area-form.js';
import { PendingOrgans } from './@components/pending-organs.js';
import { AREA_KIND_LABELS } from './@consts/area-kinds.js';

const specialtiesText = (area: ProspectAreaRecord) =>
  area.specialties.length === SPECIALTIES.length
    ? t('all_specialties')
    : area.specialties.map((specialty) => t(specialty)).join(', ');

// Where the area is and, under it, its kind (with the radius or how many cities).
const placeText = (area: ProspectAreaRecord) => {
  if (area.kind === 'radius')
    return { title: `${area.city}/${area.state}`, description: `${t('radius')} ${area.radiusKm} km` };
  if (area.kind === 'state') return { title: area.state, description: t(AREA_KIND_LABELS.state) };
  return { title: area.state, description: `${t(AREA_KIND_LABELS.cities)} · ${area.cities.length}` };
};

// "Minhas áreas": where the person looks for services (a radius, a state or cities; specialties) and the organs to place in a city.
export function ProspectAreasPage() {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery).data;
  const query = useQuery(prospectAreasQuery);
  const removeMutation = useMutation(deleteProspectAreaMutation(queryClient));
  const [editing, setEditing] = useState<ProspectAreaRecord | 'new'>();
  const [removing, setRemoving] = useState<ProspectAreaRecord>();
  const canEdit = Boolean(session && can(session, 'prospecting', 'update'));
  const areas = query.data?.areas ?? [];
  const pendingOrgans = query.data?.pendingOrgans ?? [];

  function remove() {
    if (!removing) return;
    removeMutation.mutate(removing.id, { onSuccess: () => setRemoving(undefined) });
  }

  return (
    <Card asPage>
      <CardHeader title={t('my_areas')} description={t('my_areas_description')}>
        {canEdit && (
          <CardAction>
            <Button onClick={() => setEditing('new')}>{t('new_area')}</Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="gap-8">
        {query.isLoading ? (
          <DefaultLoading />
        ) : query.isError ? (
          <DefaultEmptyData
            title={t('load_error')}
            action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
          />
        ) : !areas.length ? (
          <AreaInvitation action={canEdit && <Button onClick={() => setEditing('new')}>{t('new_area')}</Button>} />
        ) : (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('area')}</TableHead>
                  <TableHead>{t('specialties')}</TableHead>
                  <TableHead>{t('court_divisions')}</TableHead>
                  <TableHead>{t('courts')}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {areas.map((area) => (
                  <TableRow
                    key={area.id}
                    onClick={canEdit ? () => setEditing(area) : undefined}
                    className={canEdit ? 'cursor-pointer' : undefined}
                  >
                    <TableCell>
                      <TableIdentity icon={MapPin} {...placeText(area)} />
                    </TableCell>
                    <TableCell>
                      <TableStack width="text">{specialtiesText(area)}</TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{area.divisions}</TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStack width="text">{area.courts.join(', ')}</TableStack>
                    </TableCell>
                    <TableCell>
                      {canEdit && (
                        <TableRowActions label={t('actions')}>
                          <TableRowAction onClick={() => setEditing(area)}>{t('edit')}</TableRowAction>
                          <TableRowAction onClick={() => setRemoving(area)}>{t('remove')}</TableRowAction>
                        </TableRowActions>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
        {pendingOrgans.length > 0 && <PendingOrgans organs={pendingOrgans} canEdit={canEdit} />}
      </CardContent>
      {editing && <AreaForm area={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {removing && (
        <ConfirmDialog
          title={t('remove_area')}
          description={t('action_cannot_be_undone')}
          confirmLabel={t('remove')}
          pending={removeMutation.isPending}
          errorMessage={removeMutation.error?.message}
          onConfirm={remove}
          onClose={() => {
            removeMutation.reset();
            setRemoving(undefined);
          }}
        />
      )}
    </Card>
  );
}

export const Route = createFileRoute('/_private/prospecting/areas/')({
  component: ProspectAreasPage,
  staticData: { title: t('my_areas') },
});
