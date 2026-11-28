import { caseLabel } from '@ethica/contracts';
import { ItemTitle } from '@ethica/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ethica/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { CASE_STATUS_VARIANT, casePhaseLabel } from '@/components/case-labels.js';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { sideLabel } from '@/components/party-labels.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { partyProcessesQuery } from '@/query/party.js';

// Cases the party appears in (IMP-03.3), with its side and role in each one.
export function PartyCases({ partyId }: { partyId: string }) {
  const navigate = useNavigate();
  const query = useQuery(partyProcessesQuery(partyId));
  return (
    <section className="flex w-full min-w-0 flex-col gap-2">
      <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
        {t('expert_cases')}
      </ItemTitle>
      {query.isLoading ? (
        <DefaultLoading />
      ) : !query.data?.length ? (
        <DefaultEmptyData title={t('no_expert_cases_for_party')} />
      ) : (
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('expert_case')}</TableHead>
                <TableHead>{t('side')}</TableHead>
                <TableHead>{t('service_phase')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((legalCase) => {
                const link = legalCase.parties.find((party) => party.partyId === partyId);
                return (
                  <TableRow
                    key={legalCase.id}
                    className="cursor-pointer"
                    onClick={() => navigate({ to: '/expert-cases/details', search: { id: legalCase.id } })}
                  >
                    <TableCell>
                      <TableIdentity title={caseLabel(legalCase)} description={legalCase.subject} />
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{link ? sideLabel(link.side, legalCase.courtType) : '—'}</TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStatus variant={CASE_STATUS_VARIANT[legalCase.status]}>
                        {casePhaseLabel(legalCase.phase)}
                      </TableStatus>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataTable>
      )}
    </section>
  );
}
