import { Button } from '@ethica/ui/components/button';
import { DropdownMenuItem } from '@ethica/ui/components/dropdown-menu';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { DataTable } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { PageMenu } from '@/components/page-menu.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type CourtDivisionRecord, courtDivisionsQuery } from '@/query/court-division.js';
import { can, sessionQuery } from '@/query/session.js';
import { CourtDivisionForm } from './@components/court-division-form.js';
import { CourtDivisionNoteDialog } from './@components/court-division-note-dialog.js';
import { CourtDivisionSuggestions } from './@components/court-division-suggestions.js';
import { CourtDivisionsImportDialog } from './@components/court-divisions-import-dialog.js';
import { CourtDivisionsTable } from './@components/court-divisions-table.js';
import { useCourtDivisionsFilters } from './@hooks/use-court-divisions-filters.js';
import { type CourtDivisionsSearch, courtDivisionsSearchSchema } from './@interface/court-divisions.interface.js';
import { courtDivisionExportColumns } from './@utils/court-division-export-columns.js';

// Name compared without case and accents, on the list already filtered by state and city (AD-151).
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

type Dialog =
  | { kind: 'form'; division?: CourtDivisionRecord }
  | { kind: 'suggestions' | 'note'; division: CourtDivisionRecord }
  | { kind: 'import' };

// Contact book of court divisions (VAR-01): filter state and city and see the contacts.
export function CourtDivisionsPage() {
  const search = useSearch({ strict: false }) as CourtDivisionsSearch;
  const navigate = useNavigate({ from: '/court-divisions/' });
  const session = useQuery(sessionQuery).data;
  const query = useQuery(courtDivisionsQuery({ state: search.state, city: search.city, courtType: search.courtType }));
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const canCreate = Boolean(session && can(session, 'court_divisions', 'create'));
  const canUpdate = Boolean(session && can(session, 'court_divisions', 'update'));
  const filtering = [search.q, search.state, search.city, search.courtType].some(Boolean);
  const items = (query.data ?? []).filter((item) => !search.q || normalize(item.name).includes(normalize(search.q)));

  function update(patch: Partial<CourtDivisionsSearch>) {
    navigate({ search: (prev: CourtDivisionsSearch) => ({ ...prev, ...patch }), replace: true });
  }

  const filters = useCourtDivisionsFilters(search, update);

  return (
    <Card asPage>
      <CardHeader title={t('court_divisions')} description={t('court_divisions_page_description')}>
        {canCreate && (
          <CardAction>
            <Button onClick={() => setDialog({ kind: 'form' })}>{t('add')}</Button>
            <PageMenu>
              <DropdownMenuItem onClick={() => setDialog({ kind: 'import' })}>
                {t('import_spreadsheet')}
              </DropdownMenuItem>
            </PageMenu>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {/* The whole filtered list is on screen: no "all filtered" option. */}
        <DataTable
          search={{ value: search.q, onChange: (q) => update({ q }) }}
          filters={{ items: filters }}
          export={{ title: t('court_divisions'), columns: courtDivisionExportColumns, rows: items }}
        >
          {query.isLoading ? (
            <DefaultLoading />
          ) : query.isError ? (
            <DefaultEmptyData
              title={t('load_error')}
              action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
            />
          ) : !items.length ? (
            <DefaultEmptyData
              title={filtering ? t('no_records_match_filters') : t('no_court_divisions_yet')}
              description={filtering ? undefined : t('no_court_divisions_yet_description')}
            />
          ) : (
            <CourtDivisionsTable
              data={items}
              onSuggestions={(division) => setDialog({ kind: 'suggestions', division })}
              onEdit={canUpdate ? (division) => setDialog({ kind: 'form', division }) : undefined}
              onNote={canUpdate ? (division) => setDialog({ kind: 'note', division }) : undefined}
            />
          )}
        </DataTable>
      </CardContent>
      {dialog?.kind === 'form' && <CourtDivisionForm division={dialog.division} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'suggestions' && (
        <CourtDivisionSuggestions divisionId={dialog.division.id} canVote={canUpdate} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'note' && (
        <CourtDivisionNoteDialog division={dialog.division} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'import' && <CourtDivisionsImportDialog onClose={() => setDialog(null)} />}
    </Card>
  );
}

export const Route = createFileRoute('/_private/court-divisions/')({
  component: CourtDivisionsPage,
  staticData: { title: t('court_divisions') },
  validateSearch: (search: Record<string, unknown>): CourtDivisionsSearch => courtDivisionsSearchSchema.parse(search),
});
