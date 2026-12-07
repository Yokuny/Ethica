import { Button } from '@fielddesk/ui/components/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { AppLink } from '@/components/app-link.js';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Panel } from '@/components/panel.js';
import { ReceiptForm } from '@/components/receipt-form.js';
import { RecordStat, RecordStats } from '@/components/record.js';
import { SuggestionPreview } from '@/components/suggestion-button.js';
import { categoryLabel, STATE_VARIANT, stateLabel, transactionState } from '@/components/transaction-labels.js';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { formatMoney } from '@/lib/helpers/money.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CaseRecord } from '@/query/case.js';
import type { NotificationRecord } from '@/query/notification.js';
import { transactionsQuery } from '@/query/transaction.js';
import { caseFinance } from '../@utils/case-finance.js';
import { ExpenseForm } from './expense-form.js';

const ENTRIES_LIMIT = 100;

// Service money (SRV-04, SRV-05): payment from the receipts, expenses and the net fee, plus every
// entry of the service. Only for whoever sees finance (AD-137); posting an expense needs `finance` create and
// a receipt on the fee needs `finance` update (the installments route). A receipt suggestion of the court (AD-269)
// is simulated at the top once the page reveals it (AD-318).
export function CaseFinance({
  legalCase,
  canCreate,
  canUpdate,
  suggestions = [],
  reveal = 0,
}: {
  legalCase: CaseRecord;
  canCreate: boolean;
  canUpdate: boolean;
  suggestions?: NotificationRecord[];
  reveal?: number;
}) {
  const navigate = useNavigate();
  const transactions = useQuery(transactionsQuery({ caseId: legalCase.id, limit: ENTRIES_LIMIT }));
  const [adding, setAdding] = useState<'expense' | 'receipt' | null>(null);
  const today = formatDisplayDate(new Date());
  const items = transactions.data?.items ?? [];
  const finance = caseFinance(legalCase, items);

  return (
    <Panel
      icon={<Wallet />}
      title={t('service_finance')}
      empty={transactions.isSuccess && !items.length && !finance.baseCents}
      description={t('service_finance_description')}
      reveal={suggestions.length ? reveal : 0}
      actions={
        <>
          <AppLink to="/finance" search={{ caseId: legalCase.id }}>
            {t('financial_entries')}
          </AppLink>
          {canUpdate && finance.openFee && (
            <Button variant="outline" onClick={() => setAdding('receipt')}>
              {t('register_receipt')}
            </Button>
          )}
          {canCreate && (
            <Button variant="outline" onClick={() => setAdding('expense')}>
              {t('add_expense')}
            </Button>
          )}
        </>
      }
    >
      {reveal > 0 && suggestions.map((suggestion) => <SuggestionPreview key={suggestion.id} suggestion={suggestion} />)}
      {transactions.isLoading ? (
        <DefaultLoading />
      ) : (
        <div className="grid gap-6">
          <RecordStats>
            <RecordStat label={t('base_fees')} value={formatMoney(finance.baseCents)} />
            <RecordStat
              label={t('payment')}
              value={t(finance.payment)}
              hint={`${t('received')}: ${formatMoney(finance.receivedCents)}`}
            />
            <RecordStat label={t('expenses')} value={formatMoney(finance.expensesCents)} />
            <RecordStat label={t('net_fees')} value={formatMoney(finance.netCents)} />
          </RecordStats>
          {!items.length ? (
            <DefaultEmptyData title={t('no_entries_yet')} />
          ) : (
            <DataTable>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('entry')}</TableHead>
                    <TableHead>{t('due_date')}</TableHead>
                    <TableHead>{t('amount')}</TableHead>
                    <TableHead>{t('situation')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const state = transactionState(item, today);
                    return (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer"
                        onClick={() => navigate({ to: '/finance', search: { caseId: legalCase.id } })}
                      >
                        <TableCell>
                          <TableIdentity title={categoryLabel(item)} description={item.description} />
                        </TableCell>
                        <TableCell>
                          <TableStack width="fit">{formatDate(new Date(`${item.dueDate}T12:00:00`))}</TableStack>
                        </TableCell>
                        <TableCell>
                          <TableStack width="fit" className="tabular-nums">
                            {item.status === 'canceled'
                              ? formatMoney(0)
                              : `${item.kind === 'expense' ? '−' : ''}${formatMoney(item.amountCents)}`}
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
        </div>
      )}
      {adding === 'expense' && <ExpenseForm caseId={legalCase.id} onClose={() => setAdding(null)} />}
      {adding === 'receipt' && finance.openFee && (
        <ReceiptForm transaction={finance.openFee} onClose={() => setAdding(null)} />
      )}
    </Panel>
  );
}
