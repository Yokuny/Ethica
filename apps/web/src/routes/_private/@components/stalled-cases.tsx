import { caseLabel, STALLED_CASE_DAYS } from '@fielddesk/contracts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useNavigate } from '@tanstack/react-router';
import { AppLink } from '@/components/app-link.js';
import { DataTable, TableIdentity, TableStack } from '@/components/data-table.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { StalledCases } from '@/query/case.js';

// "Stalled cases" block (GES-05): the oldest ones without movement and the way to the PDF.
export function StalledCasesList({ stalled }: { stalled: StalledCases }) {
  const navigate = useNavigate();
  return (
    <div className="grid gap-3">
      <DataTable>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('expert_case')}</TableHead>
              <TableHead>{t('situation')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stalled.items.map((legalCase) => (
              <TableRow
                key={legalCase.id}
                className="cursor-pointer"
                onClick={() => navigate({ to: '/expert-cases/details', search: { id: legalCase.id } })}
              >
                <TableCell>
                  <TableIdentity title={caseLabel(legalCase)} description={legalCase.subject} />
                </TableCell>
                <TableCell>
                  <TableStack width="fit">{`${legalCase.stalledDays} ${t('days_without_movement')}`}</TableStack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTable>
      <AppLink to="/reports" as="description">
        {`${stalled.total} ${t('stalled_more_than')} ${STALLED_CASE_DAYS} ${t('days')} · ${t('stalled_report_pdf')}`}
      </AppLink>
    </div>
  );
}
