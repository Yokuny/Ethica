import { Button } from '@ethica/ui/components/button';
import { ItemTitle } from '@ethica/ui/components/item';
import { Separator } from '@ethica/ui/components/separator';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, useSearch } from '@tanstack/react-router';
import { ArrowUpRight, Landmark } from 'lucide-react';
import type { ReactNode } from 'react';
import { courtTypeLabel } from '@/components/case-labels.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardFooter, CardHeader } from '@/components/page-card.js';
import { PanelGroup } from '@/components/panel.js';
import { RecordHeader, RecordHeading, RecordStat, RecordStats } from '@/components/record.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { courtDivisionQuery } from '@/query/court-division.js';
import { can, sessionQuery } from '@/query/session.js';
import {
  type CourtDivisionDetailsSearch,
  courtDivisionDetailsSearchSchema,
} from '../@interface/court-divisions.interface.js';
import { COURT_DIVISION_FORM_ID, CourtDivisionEditForm } from './@components/court-division-edit-form.js';
import { CourtDivisionSuggestions } from './@components/court-division-suggestions.js';

// The division page (AD-331): its contacts in the strip, filled ones first and the empty ones dimmed (AD-238), the
// suggestions of the offices and, for who edits the divisions, the form under it saved from the header and the
// footer (AD-312).
export function CourtDivisionDetailsPage() {
  const search = useSearch({ strict: false }) as CourtDivisionDetailsSearch;
  const { data: session } = useSuspenseQuery(sessionQuery);
  const query = useQuery({ ...courtDivisionQuery(search.id), enabled: Boolean(search.id), retry: false });
  const division = query.data;
  const canUpdate = can(session, 'court_divisions', 'update');
  const saveAction = division && canUpdate && (
    <Button type="submit" form={COURT_DIVISION_FORM_ID}>
      {t('save')}
    </Button>
  );
  const stats: { label: string; value?: ReactNode }[] = division
    ? [
        { label: t('court'), value: division.court },
        { label: t('city'), value: `${division.city}/${division.state}` },
        { label: t('phones'), value: division.phones },
        { label: t('email'), value: division.email },
        {
          label: t('virtual_desk'),
          value: division.virtualDesk && (
            <ItemTitle
              render={<a href={division.virtualDesk} target="_blank" rel="noopener noreferrer" />}
              className="link inline-flex w-fit items-center gap-2"
            >
              {t('open')}
              <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
            </ItemTitle>
          ),
        },
        { label: t('address'), value: division.address },
        { label: t('office_note'), value: division.note },
      ]
    : [];

  return (
    <Card asPage>
      <CardHeader title={t('details')}>{saveAction && <CardAction>{saveAction}</CardAction>}</CardHeader>
      <CardContent className="flex flex-col gap-6">
        {query.isLoading ? (
          <DefaultLoading />
        ) : !division ? (
          <DefaultEmptyData title={t('not_found')} />
        ) : (
          <>
            <RecordHeader>
              <RecordHeading
                icon={<Landmark />}
                label={[courtTypeLabel(division.courtType), division.court].filter(Boolean).join(' · ')}
                title={division.name}
                description={`${division.city}/${division.state}`}
              />
            </RecordHeader>
            <RecordStats>
              {[...stats.filter((stat) => stat.value), ...stats.filter((stat) => !stat.value)].map((stat) =>
                stat.value ? (
                  <RecordStat key={stat.label} label={stat.label} value={stat.value} />
                ) : (
                  <RecordStat
                    key={stat.label}
                    label={stat.label}
                    value="—"
                    hint={t('not_filled')}
                    className="opacity-60"
                  />
                ),
              )}
            </RecordStats>
            <PanelGroup>
              <CourtDivisionSuggestions divisionId={division.id} canVote={canUpdate} />
            </PanelGroup>
            {canUpdate && (
              <>
                <Separator />
                <CourtDivisionEditForm division={division} />
              </>
            )}
          </>
        )}
      </CardContent>
      {saveAction && (
        <CardFooter className="justify-end">
          <CardAction>{saveAction}</CardAction>
        </CardFooter>
      )}
    </Card>
  );
}

export const Route = createFileRoute('/_private/court-divisions/details/')({
  component: CourtDivisionDetailsPage,
  staticData: { title: t('details') },
  validateSearch: (search: Record<string, unknown>): CourtDivisionDetailsSearch =>
    courtDivisionDetailsSearchSchema.parse(search),
});
