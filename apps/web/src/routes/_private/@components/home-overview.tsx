import type { ListStats } from '@fielddesk/contracts';
import { Link } from '@tanstack/react-router';
import { ListTrendStat } from '@/components/list-trend-stat.js';
import { RecordStat, RecordStats } from '@/components/record.js';
import { formatMoney } from '@/lib/helpers/money.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { statCount } from '@/query/listStats.js';
import type { FinanceSummary } from '@/query/transaction.js';

const number = new Intl.NumberFormat('pt-BR');
const show = (value: number | undefined) => (value === undefined ? '—' : number.format(value));

// Home strip: what needs attention today. Financial values only for whoever sees them.
export function HomeOverview({ stats, summary }: { stats?: ListStats; summary?: FinanceSummary }) {
  const overdue = statCount(stats, 'overdue_deadlines');
  const dueSoon = statCount(stats, 'deadlines_due_soon');
  return (
    <RecordStats variant="band" role="group" aria-label={t('overview')}>
      <ListTrendStat
        label={t('open_expert_cases')}
        value={show(statCount(stats, 'open'))}
        trend={stats?.trend}
        event={t('registered_expert_cases')}
      />
      <RecordStat
        label={t('overdue_deadlines')}
        value={show(overdue)}
        // State by rule (AD-255): any overdue deadline is critical, one due soon needs attention.
        dot={overdue ? { variant: 'error' } : undefined}
        hint={overdue ? t('needs_action') : undefined}
        render={<Link to="/expert-cases" />}
      />
      <RecordStat
        label={t('deadlines_due_soon')}
        value={show(dueSoon)}
        dot={dueSoon ? { variant: 'warning' } : undefined}
      />
      {summary && (
        <RecordStat
          label={t('receivable')}
          value={formatMoney(summary.receivableCents)}
          dot={summary.lateCents ? { variant: 'error' } : undefined}
          // Under the value, as in the Dashboard: on the value line it made the row taller than the others.
          description={
            summary.lateCents ? (
              <span className="text-destructive">{`${formatMoney(summary.lateCents)} ${t('overdue').toLowerCase()}`}</span>
            ) : undefined
          }
          render={<Link to="/finance" search={{ state: 'expected' }} />}
        />
      )}
    </RecordStats>
  );
}
