import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useNavigate } from '@tanstack/react-router';
import { Landmark } from 'lucide-react';
import { courtTypeLabel } from '@/components/case-labels.js';
import { TableIdentity, TableStack } from '@/components/data-table.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CourtDivisionRecord } from '@/query/court-division.js';

// The API returns the whole filtered list (AD-151), so there is no pagination; the row opens the division page
// (AD-331). A division is never deleted (AD-321).
export function CourtDivisionsTable({ data }: { data: CourtDivisionRecord[] }) {
  const navigate = useNavigate();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('court_division')}</TableHead>
          <TableHead>{t('location')}</TableHead>
          <TableHead>{t('contact')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((division) => (
          <TableRow
            key={division.id}
            onClick={() => navigate({ to: '/court-divisions/details', search: { id: division.id } })}
            className="cursor-pointer"
          >
            <TableCell>
              <TableIdentity
                icon={Landmark}
                title={division.name}
                description={[courtTypeLabel(division.courtType), division.court].filter(Boolean).join(' · ')}
              />
            </TableCell>
            <TableCell>
              <TableStack width="text" description={division.address}>
                {`${division.city}/${division.state}`}
              </TableStack>
            </TableCell>
            <TableCell>
              <TableStack width="fit" description={division.phones ? division.email : undefined}>
                {division.phones ?? division.email ?? '—'}
              </TableStack>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
