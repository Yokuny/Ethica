import { ItemTitle } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { STATE_VARIANT, stateLabel, transactionState } from '@/components/transaction-labels.js';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { formatMoney } from '@/lib/helpers/money.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { can, sessionQuery } from '@/query/session.js';
import { transactionsQuery } from '@/query/transaction.js';

const day = (value: string) => formatDate(new Date(`${value}T12:00:00`));

// Case fees with what already came in (installments) and the balance, in the detail of an
// agenda event. Only for whoever sees finance (AD-107): for the other roles it renders nothing.
export function CaseReceipts({ caseId }: { caseId: string }) {
  const navigate = useNavigate();
  const { data: session } = useSuspenseQuery(sessionQuery);
  const allowed = can(session, 'finance');
  const query = useQuery({ ...transactionsQuery({ caseId, kind: 'income', limit: 20 }), enabled: allowed });
  const today = formatDisplayDate(new Date());

  if (!allowed) return null;

  return (
    <section className="flex w-full min-w-0 flex-col gap-2">
      <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
        {t('receipts')}
      </ItemTitle>
      {query.isLoading ? (
        <DefaultLoading />
      ) : !query.data?.items.length ? (
        <DefaultEmptyData title={t('no_fees_yet')} />
      ) : (
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('fees')}</TableHead>
                <TableHead>{t('received')}</TableHead>
                <TableHead>{t('balance_due')}</TableHead>
                <TableHead>{t('situation')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((fee) => {
                const state = transactionState(fee, today);
                return (
                  <TableRow
                    key={fee.id}
                    className="cursor-pointer"
                    onClick={() => navigate({ to: '/finance', search: { caseId } })}
                  >
                    <TableCell>
                      <TableIdentity title={formatMoney(fee.amountCents)} description={fee.description} />
                    </TableCell>
                    <TableCell>
                      {/* Each installment received, one per line under the total. */}
                      <TableStack
                        width="fit"
                        className="tabular-nums"
                        description={fee.installments.map((installment) => (
                          <span key={installment.id} className="block">
                            {[formatMoney(installment.amountCents), day(installment.date), installment.account]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        ))}
                      >
                        {formatMoney(fee.receivedCents ?? 0)}
                      </TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit" className="tabular-nums">
                        {formatMoney(fee.balanceCents ?? 0)}
                      </TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStatus variant={STATE_VARIANT[state]}>{stateLabel(state)}</TableStatus>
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
