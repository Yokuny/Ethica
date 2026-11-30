import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ethica/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { Gavel } from 'lucide-react';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Panel } from '@/components/panel.js';
import { PlanOffer } from '@/components/plan-offer.js';
import { trackedCaseDescription, trackedCaseLabel } from '@/components/tracked-case-labels.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { courtProcessQuery, trackedCasesQuery } from '@/query/automation.js';
import { hasAutomationSession, sessionQuery } from '@/query/session.js';
import { courtMovementRows } from '../@utils/court-movement-rows.js';

// Shown lines: the newest, enough to read the recent history (counted after the noise is taken out, SGD-08).
const SHOWN = 30;

// "No tribunal" (ADT-02): the process in court as the Datajud tells it, newest first. Without the module, the
// offer (AD-276). Before the first movements, the same situation as the Automação page (PAC-02). Only read:
// nothing here changes the case (AD-268).
export function CaseCourt({ caseId, processNumber }: { caseId: string; processNumber: string }) {
  const session = useQuery(sessionQuery).data;
  const active = Boolean(session && hasAutomationSession(session));
  const query = useQuery({ ...courtProcessQuery(caseId), enabled: active });
  const courtProcess = query.data;
  // The situation of this case, searched by its number in the list of the Automação page.
  const tracked = useQuery({
    ...trackedCasesQuery({ q: processNumber, limit: 5 }),
    enabled: active && query.isSuccess && !courtProcess,
  }).data?.items.find((item) => item.caseId === caseId);
  // A case not (or not yet) in the list reads as waiting, as before.
  const situation = tracked ?? { status: 'waiting' as const };

  return (
    <Panel
      icon={<Gavel />}
      title={t('court_process')}
      description={
        courtProcess
          ? [
              courtProcess.court,
              courtProcess.className,
              courtProcess.sourceUpdatedAt &&
                `${t('court_updated_at')} ${formatDate(new Date(courtProcess.sourceUpdatedAt))}`,
            ]
              .filter(Boolean)
              .join(' · ')
          : undefined
      }
    >
      {!active ? (
        <PlanOffer module="automation" />
      ) : query.isLoading ? (
        <DefaultLoading />
      ) : !courtProcess ? (
        <DefaultEmptyData title={trackedCaseLabel(situation.status)} description={trackedCaseDescription(situation)} />
      ) : (
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('case_movement')}</TableHead>
                <TableHead>{t('date')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {courtMovementRows(courtProcess.movements)
                .slice(0, SHOWN)
                .map((row) => (
                  <TableRow key={row.key}>
                    <TableCell>
                      <TableIdentity
                        title={row.count > 1 ? `${row.name} ×${row.count}` : row.name}
                        description={row.complements.join(' · ')}
                      />
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{formatDate(new Date(row.at))}</TableStack>
                    </TableCell>
                    <TableCell>
                      {row.rule && (
                        <div className="flex justify-end">
                          <TableStatus variant="info">{t('court_rule_movement')}</TableStatus>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </DataTable>
      )}
    </Panel>
  );
}
