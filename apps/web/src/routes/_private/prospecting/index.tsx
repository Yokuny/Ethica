import type { Practice } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Tabs, TabsList, TabsTrigger } from '@fielddesk/ui/components/tabs';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { profileQuery } from '@/query/account.js';
import { AssistanceList } from './@components/assistance-list.js';
import { ExpertList } from './@components/expert-list.js';
import { useProspectingSearch } from './@hooks/use-prospecting-search.js';
import {
  type ProspectingSearch,
  type ProspectingTab,
  prospectingSearchSchema,
} from './@interface/prospecting.interface.js';

const TAB_LABEL: Record<ProspectingTab, string> = {
  assistance: 'for_technical_assistant',
  expert: 'for_court_expert',
};

// The lists the person's practice reads, the first one opening by default: one when it is only one, both otherwise.
const TABS_BY_PRACTICE: Record<Practice, ProspectingTab[]> = {
  technical_assistant: ['assistance'],
  court_expert: ['expert'],
  both: ['assistance', 'expert'],
  none: ['assistance', 'expert'],
};

// Prospecção: processes of the person's areas ("Para assistente técnico") and publications naming the office's
// experts ("Para perito"), one tab each; the first tab follows the practice.
export function ProspectingPage() {
  const { search, update } = useProspectingSearch();
  const profile = useQuery(profileQuery);
  const tabs = TABS_BY_PRACTICE[profile.data?.practice ?? 'none'];
  const tab = search.tab && tabs.includes(search.tab) ? search.tab : tabs[0];

  return (
    <Card asPage>
      <CardHeader title={t('prospecting')} description={t('prospecting_page_description')}>
        <CardAction>
          <Button variant="outline" render={<Link to="/prospecting/areas" />}>
            {t('my_areas')}
          </Button>
        </CardAction>
      </CardHeader>
      {!profile.isLoading && tabs.length > 1 && (
        <Tabs
          value={tab}
          onValueChange={(next) =>
            update({ tab: next as ProspectingTab, page: 1, status: undefined, hideUnconfirmed: undefined })
          }
          className="px-(--card-spacing)"
        >
          <TabsList variant="line">
            {tabs.map((value) => (
              <TabsTrigger key={value} value={value}>
                {t(TAB_LABEL[value])}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      <CardContent>
        {/* The practice picks the list: nothing is read before it arrives. */}
        {profile.isLoading ? <DefaultLoading /> : tab === 'expert' ? <ExpertList /> : <AssistanceList />}
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/prospecting/')({
  component: ProspectingPage,
  staticData: { title: t('prospecting') },
  validateSearch: (search: Record<string, unknown>): ProspectingSearch => prospectingSearchSchema.parse(search),
});
