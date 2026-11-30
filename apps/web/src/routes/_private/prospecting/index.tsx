import { Button } from '@ethica/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { prospectAreasQuery } from '@/query/prospecting.js';
import { AreaInvitation } from './@components/area-invitation.js';

// Prospecção: the lists of publications of the person's areas (next tasks); without an area, the invitation.
export function ProspectingPage() {
  const query = useQuery(prospectAreasQuery);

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
        {query.isLoading ? (
          <DefaultLoading />
        ) : query.isError ? (
          <DefaultEmptyData
            title={t('load_error')}
            action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
          />
        ) : (
          !query.data?.areas.length && (
            <AreaInvitation action={<Button render={<Link to="/prospecting/areas" />}>{t('new_area')}</Button>} />
          )
        )}
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/prospecting/')({
  component: ProspectingPage,
  staticData: { title: t('prospecting') },
});
