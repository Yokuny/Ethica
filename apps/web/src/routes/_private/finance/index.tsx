import { Button } from '@fielddesk/ui/components/button';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { DataTable } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { ReceiptForm } from '@/components/receipt-form.js';
import { categoryItems, KIND_ITEMS } from '@/components/transaction-labels.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { can, sessionQuery } from '@/query/session.js';
import { transactionsQuery } from '@/query/transaction.js';
import { PaymentForm } from './@components/payment-form.js';
import { TransactionForm } from './@components/transaction-form.js';
import { TransactionsFilters } from './@components/transactions-filters.js';
import { TransactionsTable } from './@components/transactions-table.js';
import { useTransactionsPage } from './@hooks/use-transactions-page.js';
import { type TransactionsSearch, transactionsSearchSchema } from './@interface/transactions.interface.js';
import { transactionExportColumns } from './@utils/transaction-columns.js';

// Finance is the list of income and expense entries; the totals and charts live in the Dashboard.
export function TransactionsIndexPage() {
  const {
    search,
    update,
    panel,
    setPanel,
    handlePaginationChange,
    sorting,
    handleSortingChange,
    setStatus,
    activeFilters,
    clearFilters,
  } = useTransactionsPage();
  const navigate = useNavigate();
  const query = useQuery(transactionsQuery(search));
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery).data;
  const items = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / search.limit));

  return (
    <Card asPage>
      <CardHeader title={t('finance')} description={t('receivable_and_expenses')}>
        {session && can(session, 'finance', 'create') && (
          <CardAction>
            <Button onClick={() => setPanel({ kind: 'create' })}>{t('add')}</Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          filters={{
            options: {
              label: t('category'),
              items: KIND_ITEMS.filter((item) => !search.kind || item.value === search.kind).flatMap((item) =>
                categoryItems(item.value),
              ),
              value: search.category,
              onChange: (category) => update({ category: category as TransactionsSearch['category'], page: 1 }),
            },
          }}
          toolbar={<TransactionsFilters search={search} onChange={update} />}
          export={{
            title: t('finance'),
            columns: transactionExportColumns,
            rows: items,
            fetchPage: (page, limit) => queryClient.fetchQuery(transactionsQuery({ ...search, page, limit })),
          }}
        >
          {query.isLoading ? (
            <DefaultLoading />
          ) : query.isError ? (
            <DefaultEmptyData
              title={t('load_error')}
              action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
            />
          ) : !items.length ? (
            activeFilters ? (
              <DefaultEmptyData
                title={t('no_records_match_filters')}
                action={<Button onClick={clearFilters}>{t('clear_filters')}</Button>}
              />
            ) : (
              <DefaultEmptyData title={t('no_entries_yet')} description={t('use_add_to_create_first')} />
            )
          ) : (
            <TransactionsTable
              data={items}
              pageCount={pageCount}
              pageIndex={search.page - 1}
              pageSize={search.limit}
              onPaginationChange={handlePaginationChange}
              sorting={sorting}
              onSortingChange={handleSortingChange}
              onRowClick={(transaction) => navigate({ to: '/finance/details', search: { id: transaction.id } })}
              onStatus={setStatus}
              onReceive={(transaction) => setPanel({ kind: 'receive', transaction })}
              onPay={(transaction) => setPanel({ kind: 'pay', transaction })}
            />
          )}
        </DataTable>
      </CardContent>
      {panel?.kind === 'create' && <TransactionForm onClose={() => setPanel(null)} />}
      {panel?.kind === 'receive' && <ReceiptForm transaction={panel.transaction} onClose={() => setPanel(null)} />}
      {panel?.kind === 'pay' && <PaymentForm transaction={panel.transaction} onClose={() => setPanel(null)} />}
    </Card>
  );
}

export const Route = createFileRoute('/_private/finance/')({
  component: TransactionsIndexPage,
  staticData: { title: t('finance') },
  validateSearch: (search: Record<string, unknown>): TransactionsSearch => transactionsSearchSchema.parse(search),
});
