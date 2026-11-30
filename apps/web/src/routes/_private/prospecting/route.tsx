import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Card, CardContent, CardHeader } from '@/components/page-card.js';
import { PlanOffer } from '@/components/plan-offer.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { hasModuleSession, sessionQuery } from '@/query/session.js';

// Layout of the Prospecção: without the complete package (AD-329) the office sees the offer in place of the lists and
// the areas, and nothing asks the API (it would answer `prospecting_required`).
export function ProspectingLayout() {
  const session = useQuery(sessionQuery).data;
  if (!session || hasModuleSession(session, 'prospecting')) return <Outlet />;
  return (
    <Card asPage>
      <CardHeader title={t('prospecting')} description={t('prospecting_page_description')} />
      <CardContent>
        <PlanOffer module="prospecting" />
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/prospecting')({ component: ProspectingLayout });
