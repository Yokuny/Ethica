import { isTrackedNumber } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { FormDialog } from '@/components/form-dialog.js';
import { Panel } from '@/components/panel.js';
import { PlanOffer } from '@/components/plan-offer.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { courtTimelineQuery } from '@/query/automation.js';
import { type CaseRecord, removeMovementMutation } from '@/query/case.js';
import { hasAutomationSession, sessionQuery } from '@/query/session.js';
import { type MovementRow, movementRows } from '../@utils/movement-rows.js';
import { MovementForm } from './movement-form.js';

const ORIGINS: Record<MovementRow['origin'], string> = {
  manual: 'entered_by_hand',
  gazette: 'court_gazette',
  court: 'court',
};

// Everything that happened in the process, in one list (AD-360): the movements posted by hand (they count for the
// stalled case, AD-121; tapping one offers to remove it), the publications of the DJEN (tapping one opens the whole
// text) and the movements in code of the Datajud. The two court sources come with the Automação module (AD-276) and
// only for a number the automation follows; without the module, the offer.
export function CaseMovements({ legalCase }: { legalCase: CaseRecord }) {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery).data;
  const tracked =
    (legalCase.serviceType === 'expert_examination' || legalCase.serviceType === 'technical_assistance') &&
    isTrackedNumber(legalCase.processNumber);
  const timeline = useQuery({
    ...courtTimelineQuery(legalCase.id),
    enabled: tracked && Boolean(session && hasAutomationSession(session)),
  }).data;
  const removeMutation = useMutation(removeMovementMutation(queryClient));
  const [isAdding, setIsAdding] = useState(false);
  const [opened, setOpened] = useState<MovementRow | null>(null);
  const rows = movementRows(legalCase.movements, timeline);
  const { manual, publication } = opened ?? {};

  function handleRemove() {
    if (!manual || removeMutation.isPending) return;
    removeMutation.mutate(
      { caseId: legalCase.id, movementId: manual.id },
      { onSuccess: () => setOpened(null), onError: (error: Error) => toast.error(error.message) },
    );
  }

  return (
    <Panel
      icon={<History />}
      title={t('movements')}
      empty={!rows.length}
      description={t('movements_panel_description')}
      actions={
        <Button variant="outline" onClick={() => setIsAdding(true)}>
          {t('add_movement')}
        </Button>
      }
    >
      {!rows.length ? (
        <DefaultEmptyData title={t('no_movements_yet')} />
      ) : (
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('case_movement')}</TableHead>
                <TableHead>{t('date')}</TableHead>
                <TableHead>{t('origin')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.key}
                  className={row.origin === 'court' ? undefined : 'cursor-pointer'}
                  onClick={row.origin === 'court' ? undefined : () => setOpened(row)}
                >
                  <TableCell>
                    <TableIdentity title={row.title} description={row.description} />
                  </TableCell>
                  <TableCell>
                    <TableStack width="fit">{formatDate(row.at)}</TableStack>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <TableStatus variant={row.origin === 'gazette' ? 'info' : 'neutral'}>
                        {t(ORIGINS[row.origin])}
                      </TableStatus>
                      {row.rule && <TableStatus variant="info">{t('court_rule_movement')}</TableStatus>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTable>
      )}
      {tracked && <PlanOffer module="automation" />}
      {isAdding && <MovementForm caseId={legalCase.id} onClose={() => setIsAdding(false)} />}
      {opened && manual && (
        <ConfirmDialog
          title={t('remove_movement_question')}
          description={`${opened.title} · ${formatDate(opened.at)}`}
          confirmLabel={t('remove')}
          pending={removeMutation.isPending}
          onConfirm={handleRemove}
          onClose={() => setOpened(null)}
        />
      )}
      {opened && publication && (
        <FormDialog
          title={publication.kind}
          description={[publication.orgName, formatDate(opened.at)].filter(Boolean).join(' · ')}
          size="lg"
          onClose={() => setOpened(null)}
        >
          <ItemDescription className="line-clamp-none whitespace-pre-line">{publication.text}</ItemDescription>
          {publication.link && (
            <ItemDescription
              className="link"
              render={<a href={publication.link} target="_blank" rel="noopener noreferrer" />}
            >
              {t('open_publication')}
            </ItemDescription>
          )}
        </FormDialog>
      )}
    </Panel>
  );
}
