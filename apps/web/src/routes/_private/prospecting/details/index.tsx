import { Button } from '@fielddesk/ui/components/button';
import { Separator } from '@fielddesk/ui/components/separator';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, useSearch } from '@tanstack/react-router';
import { FileText } from 'lucide-react';
import { AppLink } from '@/components/app-link.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardFooter, CardHeader } from '@/components/page-card.js';
import { RecordHeader, RecordHeading, RecordStat, RecordStats, RecordStatus } from '@/components/record.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { processQuery } from '@/query/prospecting.js';
import { can, sessionQuery } from '@/query/session.js';
import { type ProspectingDetailsSearch, prospectingDetailsSearchSchema } from '../@interface/prospecting.interface.js';
import { followUp, LEAD_STATUS_VARIANT } from '../@utils/assistance-columns.js';
import { LEAD_FORM_ID, LeadForm } from './@components/lead-form.js';
import { ProcessPanels } from './@components/process-panels.js';

const day = (value: string) => formatDate(new Date(`${value}T12:00:00`));

// The process page of the Prospecção (AD-330): what the reading knows (division, open stage, parties, lawyers,
// experts, stages and publications) and, for who edits the Prospecção, the office's lead form under it, saved from
// the header and the footer (AD-312). Both lists open it.
export function ProspectingDetailsPage() {
  const search = useSearch({ strict: false }) as ProspectingDetailsSearch;
  const { data: session } = useSuspenseQuery(sessionQuery);
  const query = useQuery({
    ...processQuery(search.processNumber),
    enabled: Boolean(search.processNumber),
    retry: false,
  });
  const process = query.data;
  const canUpdate = can(session, 'prospecting', 'update');
  const permissions = {
    close: can(session, 'prospecting', 'create') && can(session, 'expert_cases', 'create'),
    delete: can(session, 'prospecting', 'delete'),
  };
  const status = process?.lead?.status ?? 'new';
  const reached = process && followUp(process);
  const stage = process?.lead?.stage ?? process?.stage?.stage;
  const saveAction = process && canUpdate && (
    <Button type="submit" form={LEAD_FORM_ID}>
      {t('save')}
    </Button>
  );

  return (
    <Card asPage>
      <CardHeader title={t('details')}>{saveAction && <CardAction>{saveAction}</CardAction>}</CardHeader>
      <CardContent className="flex flex-col gap-6">
        {query.isLoading ? (
          <DefaultLoading />
        ) : !process ? (
          <DefaultEmptyData title={t('not_found')} />
        ) : (
          <>
            <RecordHeader>
              <RecordHeading
                icon={<FileText />}
                label={[process.court, process.className].filter(Boolean).join(' · ')}
                title={process.processNumber}
                description={
                  process.division
                    ? `${process.division.name} · ${process.division.city}/${process.division.state}`
                    : process.orgName
                }
              />
              <div className="flex flex-wrap items-center gap-3">
                {process.impediment && <RecordStatus variant="error" label={t('possible_impediment')} pulse={false} />}
                {reached && (
                  <RecordStatus
                    variant={reached === 'follow_up_today' ? 'warning' : 'error'}
                    label={t(reached)}
                    pulse={false}
                  />
                )}
                <RecordStatus variant={LEAD_STATUS_VARIANT[status]} label={t(status)} pulse={false} />
              </div>
            </RecordHeader>
            <RecordStats>
              <RecordStat label={t('stage')} value={stage ? t(stage) : '—'} />
              <RecordStat label={t('deadline')} value={process.stage ? day(process.stage.closesOn) : '—'} />
              <RecordStat
                label={t('specialty')}
                value={process.specialties.length ? process.specialties.map(t).join(', ') : t('specialty_to_confirm')}
              />
              <RecordStat
                label={t('assignee')}
                value={process.lead?.user?.name ?? '—'}
                description={
                  process.lead?.caseId ? (
                    <AppLink to="/expert-cases/details" search={{ id: process.lead.caseId }} as="description">
                      {t('open_expert_case')}
                    </AppLink>
                  ) : undefined
                }
              />
            </RecordStats>
            <ProcessPanels process={process} />
            {canUpdate && (
              <>
                <Separator />
                <LeadForm process={process} can={permissions} />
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

export const Route = createFileRoute('/_private/prospecting/details/')({
  component: ProspectingDetailsPage,
  staticData: { title: t('details') },
  validateSearch: (search: Record<string, unknown>): ProspectingDetailsSearch =>
    prospectingDetailsSearchSchema.parse(search),
});
