import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ethica/ui/components/table';
import { Landmark } from 'lucide-react';
import { courtTypeLabel } from '@/components/case-labels.js';
import { TableIdentity, TableRowAction, TableRowActions, TableStack } from '@/components/data-table.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CourtDivisionRecord } from '@/query/court-division.js';

type CourtDivisionsTableProps = {
  data: CourtDivisionRecord[];
  onSuggestions: (division: CourtDivisionRecord) => void;
  // Suggesting a change and the office note need the `update` permission.
  onEdit?: (division: CourtDivisionRecord) => void;
  onNote?: (division: CourtDivisionRecord) => void;
};

// The API returns the whole filtered list (AD-151), so there is no pagination; the row opens the suggestions.
// A division is never deleted (AD-321).
export function CourtDivisionsTable({ data, onSuggestions, onEdit, onNote }: CourtDivisionsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('court_division')}</TableHead>
          <TableHead>{t('location')}</TableHead>
          <TableHead>{t('contact')}</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((division) => (
          <TableRow key={division.id} onClick={() => onSuggestions(division)} className="cursor-pointer">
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
            <TableCell>
              <TableRowActions label={t('actions')}>
                <TableRowAction onClick={() => onSuggestions(division)}>{t('suggestions')}</TableRowAction>
                {onEdit && <TableRowAction onClick={() => onEdit(division)}>{t('suggest_change')}</TableRowAction>}
                {onNote && <TableRowAction onClick={() => onNote(division)}>{t('office_note')}</TableRowAction>}
              </TableRowActions>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
