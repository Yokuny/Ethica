import { Button } from '@fielddesk/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { FileSignature, Files, ListTree, Variable } from 'lucide-react';
import { HubIllustration } from '@/components/hub-illustration.js';
import { LinkCard, LinkCardList } from '@/components/link-card.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { PageIntro } from '@/components/page-intro.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { can, sessionQuery } from '@/query/session.js';

// Module hub: drafted reports and opinions and the office templates.
export function ReportsIndexPage() {
  const session = useQuery(sessionQuery).data;
  return (
    <Card asPage>
      <CardHeader title={t('reports_and_opinions')}>
        {session && can(session, 'expert_reports', 'create') && (
          <CardAction>
            <Button nativeButton={false} role="link" render={<Link to="/expert-reports/add">{t('new_report')}</Link>} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="max-w-4xl gap-8">
        <PageIntro
          title={t('reports_and_opinions')}
          description={t('reports_page_hub_description')}
          illustration={<HubIllustration icon={FileSignature} />}
          heading={t('write_the_report_without_retyping')}
          text={t('reports_hub_text')}
          features={[
            { icon: ListTree, label: t('sections_yes_no') },
            { icon: Variable, label: t('case_variables') },
            { icon: Files, label: t('pdf_and_word') },
          ]}
        />
        <LinkCardList>
          <LinkCard
            icon={FileSignature}
            title={t('reports_and_opinions')}
            meta={[t('draft'), t('completed_report')]}
            render={<Link to="/expert-reports/list" />}
          />
          <LinkCard
            icon={ListTree}
            title={t('report_templates')}
            meta={[t('standard_library'), t('office_library')]}
            render={<Link to="/expert-reports/templates" />}
          />
        </LinkCardList>
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/expert-reports/')({
  component: ReportsIndexPage,
  staticData: { title: t('reports_and_opinions') },
});
