import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useNavigate } from '@tanstack/react-router';
import { APPOINTMENT_TYPE_VARIANT } from '@/components/appointment-labels.js';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { formatDateTime } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { AppointmentRecord } from '@/query/appointment.js';

// Upcoming appointments; each row opens the agenda on its day.
export function UpcomingAppointments({ items }: { items: AppointmentRecord[] }) {
  const navigate = useNavigate();
  return (
    <DataTable>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('commitment')}</TableHead>
            <TableHead>{t('when')}</TableHead>
            <TableHead>{t('type')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow
              key={item.id}
              className="cursor-pointer"
              onClick={() => navigate({ to: '/agenda', search: { date: formatDisplayDate(item.start), view: 'day' } })}
            >
              <TableCell>
                <TableIdentity
                  title={item.title}
                  description={[item.caseNumber, item.location].filter(Boolean).join(' · ')}
                />
              </TableCell>
              <TableCell>
                <TableStack width="fit">{formatDateTime(item.start)}</TableStack>
              </TableCell>
              <TableCell>
                <TableStatus variant={APPOINTMENT_TYPE_VARIANT[item.type]}>{t(item.type)}</TableStatus>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataTable>
  );
}
