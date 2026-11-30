import { LEAD_STATUSES } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { ToggleGroup, ToggleGroupItem } from '@ethica/ui/components/toggle-group';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Checkbox } from '@/components/checkbox.js';
import { DataTable } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type AssistanceItem, assistanceQuery } from '@/query/prospecting.js';
import { can, sessionQuery } from '@/query/session.js';
import { useProspectingSearch } from '../@hooks/use-prospecting-search.js';
import type { ProspectingSearch } from '../@interface/prospecting.interface.js';
import { AreaInvitation } from './area-invitation.js';
import { AssistanceTable } from './assistance-table.js';
import { LeadDialog } from './lead-dialog.js';

const STATUS_ITEMS = LEAD_STATUSES.map((value) => ({ value, label: t(value) }));

// "Para assistente técnico": processes with an open stage in the areas, the funnel opening from the row.
// Without an area in the scope, the invitation (the scope stays reachable: a colleague's area counts in "office").
export function AssistanceList() {
  const { search, update, handlePaginationChange, hasFilters, clearFilters } = useProspectingSearch();
  const query = useQuery(
    assistanceQuery({
      page: search.page,
      limit: search.limit,
      scope: search.scope,
      hideUnconfirmed: search.hideUnconfirmed,
      status: search.status,
    }),
  );
  const session = useQuery(sessionQuery).data;
  const [selected, setSelected] = useState<AssistanceItem | null>(null);
  const permissions = {
    update: Boolean(session && can(session, 'prospecting', 'update')),
    close: Boolean(session && can(session, 'prospecting', 'create') && can(session, 'expert_cases', 'create')),
    delete: Boolean(session && can(session, 'prospecting', 'delete')),
  };
  const items = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / search.limit));

  return (
    <>
      <DataTable
        filters={{
          options: {
            label: t('situation'),
            items: STATUS_ITEMS,
            value: search.status,
            onChange: (status) => update({ status: status as ProspectingSearch['status'], page: 1 }),
          },
        }}
        toolbar={
          <>
            <ToggleGroup
              aria-label={t('areas')}
              value={search.scope}
              onValueChange={(scope) => update({ scope: scope as ProspectingSearch['scope'], page: 1 })}
            >
              <ToggleGroupItem value="mine">{t('my_areas')}</ToggleGroupItem>
              <ToggleGroupItem value="office">{t('whole_office')}</ToggleGroupItem>
            </ToggleGroup>
            <Checkbox
              label={t('hide_specialty_to_confirm')}
              checked={search.hideUnconfirmed === 'true'}
              onCheckedChange={(checked) => update({ hideUnconfirmed: checked ? 'true' : undefined, page: 1 })}
            />
          </>
        }
      >
        {query.isLoading ? (
          <DefaultLoading />
        ) : query.isError ? (
          <DefaultEmptyData
            title={t('load_error')}
            action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
          />
        ) : query.data?.needsArea ? (
          <AreaInvitation action={<Button render={<Link to="/prospecting/areas" />}>{t('new_area')}</Button>} />
        ) : !items.length ? (
          hasFilters ? (
            <DefaultEmptyData
              title={t('no_records_match_filters')}
              action={<Button onClick={clearFilters}>{t('clear_filters')}</Button>}
            />
          ) : (
            <DefaultEmptyData
              title={t('no_open_processes_in_region')}
              description={t('no_open_processes_in_region_description')}
            />
          )
        ) : (
          <AssistanceTable
            data={items}
            pageCount={pageCount}
            pageIndex={search.page - 1}
            pageSize={search.limit}
            onPaginationChange={handlePaginationChange}
            onRowClick={setSelected}
          />
        )}
      </DataTable>
      {selected && <LeadDialog item={selected} can={permissions} onClose={() => setSelected(null)} />}
    </>
  );
}
