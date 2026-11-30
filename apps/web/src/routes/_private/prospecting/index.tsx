import { Button } from '@ethica/ui/components/button';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { AssistanceList } from './@components/assistance-list.js';
import { type AssistanceSearch, assistanceSearchSchema } from './@interface/prospecting.interface.js';

// Prospecção: the processes of the person's areas (the "Para perito" list joins as a tab later).
export function ProspectingPage() {
  return (
    <Card asPage>
      <CardHeader title={t('prospecting')} description={t('prospecting_page_description')}>
        <CardAction>
          <Button variant="outline" render={<Link to="/prospecting/areas" />}>
            {t('my_areas')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <AssistanceList />
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/prospecting/')({
  component: ProspectingPage,
  staticData: { title: t('prospecting') },
  validateSearch: (search: Record<string, unknown>): AssistanceSearch => assistanceSearchSchema.parse(search),
});
