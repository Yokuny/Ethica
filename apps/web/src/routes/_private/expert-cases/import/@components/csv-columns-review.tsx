import { CSV_IMPORT_FIELDS, type CsvImportField } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@fielddesk/ui/components/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { DataTable, TableIdentity, TableStatus } from '@/components/data-table.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { CsvColumn } from '../../@query/import.js';
import { CSV_FIELD_LABEL } from '../@consts/field-labels.js';

const FIELD_ITEMS = CSV_IMPORT_FIELDS.map((value) => ({ value, label: t(CSV_FIELD_LABEL[value]) }));

// Each spreadsheet column with the field it goes to (RSV-04); the ones not recognized for sure carry the "Não reconhecida" status.
export function CsvColumnsReview({
  columns,
  fields,
  onFieldChange,
  onSubmit,
}: {
  columns: CsvColumn[];
  fields: CsvImportField[];
  onFieldChange: (index: number, field: CsvImportField) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="grid gap-4">
      <ItemDescription className="line-clamp-none">{t('check_columns_description')}</ItemDescription>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ItemTitle role="heading" aria-level={2} className="text-base">
          {t('check_columns')}
        </ItemTitle>
        <Button onClick={onSubmit}>{t('import')}</Button>
      </div>
      <DataTable>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('column')}</TableHead>
              <TableHead>{t('situation')}</TableHead>
              <TableHead>{t('field')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {columns.map((column, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the columns are the fixed order of the spreadsheet, and a header may repeat.
              <TableRow key={index}>
                <TableCell>
                  <TableIdentity title={column.header} description={`${t('example')}: ${column.sample ?? '-'}`} />
                </TableCell>
                <TableCell>
                  <TableStatus variant={column.certain ? 'success' : 'warning'}>
                    {column.certain ? t('recognized') : t('not_recognized')}
                  </TableStatus>
                </TableCell>
                <TableCell>
                  <Select
                    items={FIELD_ITEMS}
                    value={fields[index]}
                    onValueChange={(next) => next && onFieldChange(index, next as CsvImportField)}
                  >
                    <SelectTrigger className="w-64" aria-label={`${t('field')}: ${column.header}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTable>
    </div>
  );
}
