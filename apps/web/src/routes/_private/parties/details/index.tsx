import { Badge } from '@ethica/ui/components/badge';
import { Button } from '@ethica/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useSearch } from '@tanstack/react-router';
import { Briefcase, User } from 'lucide-react';
import { useState } from 'react';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { partyIdentification } from '@/components/party-labels.js';
import { RecordHeader, RecordHeading, RecordStat, RecordStats } from '@/components/record.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { partyProcessesQuery, partyQuery } from '@/query/party.js';
import { PartyForm } from '../@components/party-form.js';
import { PartyCases } from './@components/party-cases.js';
import { type PartyDetailsSearch, partyDetailsSearchSchema } from './@interface/party-details.interface.js';

export function PartyDetailsPage() {
  const search = useSearch({ strict: false }) as PartyDetailsSearch;
  const query = useQuery({ ...partyQuery(search.id), retry: false });
  const party = query.data;
  // The same request as the services block below (shared cache): the office already worked with them (AD-343).
  const cases = useQuery({ ...partyProcessesQuery(search.id), enabled: Boolean(party) });
  const casesCount = cases.data?.length ?? 0;
  const [editing, setEditing] = useState(false);
  // The main data in the strip, as on the service page: filled ones first, the empty ones dimmed (AD-238).
  const stats = party
    ? [
        { label: party.type === 'lawyer' ? 'OAB' : t('cpf_cnpj'), value: partyIdentification(party) },
        { label: t('email'), value: party.email },
        { label: t('phone'), value: party.phone },
      ]
    : [];

  return (
    <Card asPage>
      <CardHeader title={t('details')}>
        {party && (
          <CardAction>
            <Button variant="outline" onClick={() => setEditing(true)}>
              {t('edit')}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      {query.isLoading ? (
        <CardContent>
          <DefaultLoading />
        </CardContent>
      ) : !party ? (
        <CardContent>
          <DefaultEmptyData title={t('not_found')} />
        </CardContent>
      ) : (
        <CardContent className="gap-6">
          <RecordHeader>
            <RecordHeading
              icon={party.type === 'lawyer' ? <Briefcase /> : <User />}
              label={t(party.type)}
              title={party.name}
              badge={
                casesCount > 0 && <Badge variant="success">{`${t('worked_together_before')} (${casesCount})`}</Badge>
              }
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
          <PartyCases partyId={party.id} />
        </CardContent>
      )}
      {editing && party && <PartyForm party={party} onClose={() => setEditing(false)} />}
    </Card>
  );
}

export const Route = createFileRoute('/_private/parties/details/')({
  component: PartyDetailsPage,
  staticData: { title: t('details') },
  validateSearch: (search: Record<string, unknown>): PartyDetailsSearch => partyDetailsSearchSchema.parse(search),
});
