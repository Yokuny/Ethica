import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Landmark } from 'lucide-react';
import { useState } from 'react';
import { DataTable, TableIdentity } from '@/components/data-table.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { linkOrganMutation, type PendingOrganRecord } from '@/query/prospecting.js';
import { type Municipality, MunicipalityPicker } from './municipality-picker.js';

// One organ: the city among the court's states, then confirm.
function PendingOrganRow({ organ, canEdit }: { organ: PendingOrganRecord; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const mutation = useMutation(linkOrganMutation(queryClient));
  const [municipality, setMunicipality] = useState<Municipality>();

  function confirm() {
    if (!municipality) return;
    mutation.mutate(
      { court: organ.court, organId: organ.orgId, ibgeCode: municipality.ibgeCode },
      {
        onSuccess: () => toast.success(t('saved_successfully')),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <TableRow>
      <TableCell>
        <TableIdentity icon={Landmark} title={organ.orgName} description={organ.court} />
      </TableCell>
      <TableCell className="min-w-64">
        <MunicipalityPicker
          states={organ.states}
          onChange={setMunicipality}
          disabled={!canEdit || mutation.isPending}
        />
      </TableCell>
      <TableCell>
        <div className="flex justify-end">
          <Button type="button" disabled={!canEdit || !municipality || mutation.isPending} onClick={confirm}>
            {t('confirm')}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

// "Órgãos sem cidade": the person places in a city the organs the reading could not; their publications then
// enter the areas.
export function PendingOrgans({ organs, canEdit }: { organs: PendingOrganRecord[]; canEdit: boolean }) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <ItemTitle role="heading" aria-level={2}>
          {t('organs_without_city')}
        </ItemTitle>
        <ItemDescription className="line-clamp-none">{t('organs_without_city_description')}</ItemDescription>
      </div>
      <DataTable>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('organ')}</TableHead>
              <TableHead>{t('city')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {organs.map((organ) => (
              <PendingOrganRow key={`${organ.court}-${organ.orgId}`} organ={organ} canEdit={canEdit} />
            ))}
          </TableBody>
        </Table>
      </DataTable>
    </section>
  );
}
