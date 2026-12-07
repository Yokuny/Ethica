import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { createFileRoute } from '@tanstack/react-router';
import { DataTable, TableIdentity, TableStatus } from '@/components/data-table.js';
import { Card, CardContent, CardHeader } from '@/components/page-card.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { RULE_ITEMS } from './@utils/rule-items.js';

// What each court movement brings (AD-268), reached from the "…" menu of the Automação page.
export function AutomationRulesPage() {
  return (
    <Card asPage>
      <CardHeader title={t('automation_rules')} description={t('automation_rules_description')} />
      <CardContent>
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('case_movement')}</TableHead>
                <TableHead>{t('type')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {RULE_ITEMS.map((item) => (
                <TableRow key={item.key}>
                  <TableCell>
                    <TableIdentity title={item.title} description={item.description} />
                  </TableCell>
                  <TableCell>
                    <TableStatus variant={item.kind === 'suggestion' ? 'warning' : 'secondary'}>
                      {t(item.kind === 'suggestion' ? 'suggestion' : 'notice')}
                    </TableStatus>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTable>
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/automation/rules/')({
  component: AutomationRulesPage,
  staticData: { title: t('automation_rules') },
});
