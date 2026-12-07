import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { DataTable, TableStack } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { formatMoney } from '@/lib/helpers/money.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type InstallmentRecord, reverseInstallmentMutation, type TransactionRecord } from '@/query/transaction.js';

const day = (value: string) => formatDate(new Date(`${value}T12:00:00`));

// Fee receipt history (AD-111): received, balance and reversal per installment.
export function InstallmentsList({
  transaction,
  onChanged,
  onReceive,
}: {
  transaction: TransactionRecord;
  onChanged: () => void;
  onReceive?: () => void;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation(reverseInstallmentMutation(queryClient));
  const [reversing, setReversing] = useState<InstallmentRecord | null>(null);

  function handleEstorno() {
    if (!reversing) return;
    mutation.mutate(
      { id: transaction.id, installmentId: reversing.id },
      { onSuccess: onChanged, onError: (error: Error) => toast.error(error.message) },
    );
  }

  return (
    <section className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid gap-1">
          <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
            {t('receipts')}
          </ItemTitle>
          <ItemDescription>{`${t('received')} ${formatMoney(transaction.receivedCents ?? 0)} · ${t('balance_due')} ${formatMoney(transaction.balanceCents ?? 0)}`}</ItemDescription>
        </div>
        {/* Same rule as the row action: an open fee (not settled nor annulled) takes receipts. */}
        {onReceive && transaction.status !== 'settled' && transaction.status !== 'canceled' && (
          <Button type="button" variant="outline" size="sm" onClick={onReceive}>
            {t('register_receipt')}
          </Button>
        )}
      </div>
      {!transaction.installments.length ? (
        <DefaultEmptyData title={t('no_receipts_yet')} />
      ) : (
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('amount')}</TableHead>
                <TableHead>{t('date')}</TableHead>
                <TableHead>{t('account')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {transaction.installments.map((installment) => (
                <TableRow key={installment.id}>
                  <TableCell>
                    <TableStack width="fit" className="tabular-nums">
                      {formatMoney(installment.amountCents)}
                    </TableStack>
                  </TableCell>
                  <TableCell>
                    <TableStack width="fit">{day(installment.date)}</TableStack>
                  </TableCell>
                  <TableCell>
                    <TableStack width="fit" tone={installment.account ? 'default' : 'muted'}>
                      {installment.account || '—'}
                    </TableStack>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={mutation.isPending}
                        onClick={() => setReversing(installment)}
                      >
                        {t('reverse_receipt')}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTable>
      )}
      {reversing && (
        <ConfirmDialog
          title={t('reverse_receipt_question')}
          description={`${formatMoney(reversing.amountCents)} · ${day(reversing.date)}`}
          confirmLabel={t('reverse_receipt')}
          pending={mutation.isPending}
          onConfirm={handleEstorno}
          onClose={() => setReversing(null)}
        />
      )}
    </section>
  );
}
