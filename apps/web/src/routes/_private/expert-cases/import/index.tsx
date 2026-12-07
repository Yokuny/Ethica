import { CSV_IMPORT_EXAMPLE, CSV_IMPORT_MAX_ROWS } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { createFileRoute } from '@tanstack/react-router';
import { Download, FileUp } from 'lucide-react';
import { useRef } from 'react';
import { CsvImportReport } from '@/components/csv-import-report.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { downloadCsvTemplate } from '@/lib/helpers/csvTemplate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { CsvColumnsReview } from './@components/csv-columns-review.js';
import { useCsvImport } from './@hooks/use-csv-import.js';

// Batch import of any spreadsheet (IMP-02, RSV-04): upload, check the columns and per-row report.
export function CasesImportPage() {
  const { handleFile, columns, fields, setField, submit, result, fileError, isPending } = useCsvImport();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Card asPage>
      <CardHeader title={t('import')} description={t('import_expert_cases_description')}>
        <CardAction>
          <Button
            variant="outline"
            onClick={() =>
              downloadCsvTemplate(Object.keys(CSV_IMPORT_EXAMPLE), CSV_IMPORT_EXAMPLE, 'modelo-importacao-servicos.csv')
            }
          >
            <Download />
            {t('download_template')}
          </Button>
          <Button disabled={isPending} onClick={() => inputRef.current?.click()}>
            <FileUp />
            {columns ? t('choose_another_file') : t('choose_csv_file')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="gap-6">
        <section className="flex w-full min-w-0 flex-col gap-2">
          <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
            {t('csv_format')}
          </ItemTitle>
          <ItemDescription className="line-clamp-none">{t('csv_format_description')}</ItemDescription>
          <ItemDescription className="line-clamp-none">
            {`${t('csv_max_rows')}: ${CSV_IMPORT_MAX_ROWS}`}
          </ItemDescription>
        </section>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('choose_csv_file')}
          onChange={handleFile}
        />
        {fileError && (
          <ItemDescription role="alert" className="text-destructive line-clamp-none">
            {fileError}
          </ItemDescription>
        )}
        {isPending ? (
          <DefaultLoading />
        ) : columns ? (
          <CsvColumnsReview columns={columns} fields={fields} onFieldChange={setField} onSubmit={submit} />
        ) : (
          result && (
            <CsvImportReport
              result={{
                ...result,
                skipped: result.skipped.map((item) => ({ line: item.line, label: item.processNumber })),
              }}
              skippedReason={t('expert_case_already_registered')}
            />
          )
        )}
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute('/_private/expert-cases/import/')({
  component: CasesImportPage,
  staticData: { title: t('import') },
});
