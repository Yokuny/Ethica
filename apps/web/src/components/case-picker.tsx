import { caseLabel } from '@fielddesk/contracts';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { serviceTypeLabel } from '@/components/case-labels.js';
import { DataTable, TableIdentity, TableStack } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { casesQuery } from '@/query/case.js';

// Find the case by number or by parties: first step of a new report (LAU-02) and of a deadline in
// The Central (AD-189, AD-263).
export function CasePicker({ onPick }: { onPick: (caseId: string) => void }) {
  const [q, setQ] = useState('');
  const [input, setInput] = useDebouncedSearch(q, setQ);
  const query = useQuery(casesQuery({ q: q || undefined, limit: 8 }));
  const items = query.data?.items ?? [];

  return (
    <section className="flex w-full min-w-0 flex-col gap-4">
      <div className="grid gap-1">
        <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
          {t('choose_expert_case')}
        </ItemTitle>
        <ItemDescription>{t('choose_expert_case_description')}</ItemDescription>
      </div>
      <DataTable search={{ value: input, onChange: setInput }}>
        {query.isLoading ? (
          <DefaultLoading />
        ) : !items.length ? (
          <DefaultEmptyData />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('expert_case')}</TableHead>
                <TableHead>{t('service_type')}</TableHead>
                <TableHead>{t('court_division')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((legalCase) => (
                <TableRow key={legalCase.id} className="cursor-pointer" onClick={() => onPick(legalCase.id)}>
                  <TableCell>
                    <TableIdentity
                      title={[legalCase.serviceOrder, caseLabel(legalCase)].filter(Boolean).join(' · ')}
                      description={legalCase.subject}
                    />
                  </TableCell>
                  <TableCell>
                    <TableStack width="fit">{serviceTypeLabel(legalCase.serviceType)}</TableStack>
                  </TableCell>
                  <TableCell>
                    <TableStack width="text">{legalCase.division ?? legalCase.court}</TableStack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataTable>
    </section>
  );
}
