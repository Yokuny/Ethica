import { Button } from '@fielddesk/ui/components/button';
import { ToggleGroup, ToggleGroupItem } from '@fielddesk/ui/components/toggle-group';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { DataTable } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { expertQuery } from '@/query/prospecting.js';
import { can, sessionQuery } from '@/query/session.js';
import { useProspectingSearch } from '../@hooks/use-prospecting-search.js';
import type { ProspectingSearch } from '../@interface/prospecting.interface.js';
import { AreaInvitation } from './area-invitation.js';
import { ExpertTable } from './expert-table.js';

// "Para perito": publications that name me (or the office's experts) as nominated or in reserve.
// Without an area in the scope, the invitation (the scope stays reachable).
export function ExpertList() {
  const navigate = useNavigate();
  const { search, update, handlePaginationChange } = useProspectingSearch();
  const query = useQuery(expertQuery({ page: search.page, limit: search.limit, scope: search.scope }));
  const session = useQuery(sessionQuery).data;
  const canRegister = Boolean(session && can(session, 'expert_cases', 'create'));
  const items = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / search.limit));

  return (
    <DataTable
      toolbar={
        <ToggleGroup
          aria-label={t('areas')}
          value={search.scope}
          onValueChange={(scope) => update({ scope: scope as ProspectingSearch['scope'], page: 1 })}
        >
          <ToggleGroupItem value="mine">{t('my_name')}</ToggleGroupItem>
          <ToggleGroupItem value="office">{t('office_experts')}</ToggleGroupItem>
        </ToggleGroup>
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
        <DefaultEmptyData
          title={t(search.scope === 'office' ? 'no_publications_with_office_names' : 'no_publications_with_name')}
          description={t('no_publications_with_name_description')}
        />
      ) : (
        <ExpertTable
          data={items}
          pageCount={pageCount}
          pageIndex={search.page - 1}
          pageSize={search.limit}
          onPaginationChange={handlePaginationChange}
          onRegister={
            canRegister
              ? (item) =>
                  navigate({
                    to: '/expert-cases/add',
                    search: {
                      processNumber: item.processNumber,
                      court: item.court,
                      courtType: item.courtType,
                      serviceType: 'expert_examination',
                      nominationDate: item.day,
                    },
                  })
              : undefined
          }
        />
      )}
    </DataTable>
  );
}
