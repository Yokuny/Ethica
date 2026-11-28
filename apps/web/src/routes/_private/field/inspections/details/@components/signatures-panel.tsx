import type { InspectionData } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { ItemDescription, ItemTitle } from '@ethica/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ethica/ui/components/table';
import { FileText } from 'lucide-react';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { PdfPreviewDialog } from '@/components/pdf-preview-dialog.js';
import { useFileDownload } from '@/hooks/useFileDownload.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { useStateSync } from '@/lib/offline/sync.js';
import { CAPACITY_KEY } from '../../../@consts/field-labels.js';
import { SignatureDialog } from './signature-dialog.js';

type SignaturesPanelProps = {
  form: UseFormReturn<InspectionData>;
  appointmentId: string;
  onSignature: (blob: Blob) => Promise<string>;
};

// Signatures of everyone at the inspection and the inspection term in PDF (LOG-06, LOG-07, AD-239). The PDF is built
// by the API, so it waits for the connection and for everything on the device to be sent.
export function SignaturesPanel({ form, appointmentId, onSignature }: SignaturesPanelProps) {
  const sync = useStateSync();
  const { download, pending: downloading } = useFileDownload();
  const [signing, setSigning] = useState<number | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const attendees = form.watch('attendees');
  const path = `/documents/inspections/${appointmentId}`;
  const waiting = !sync.online
    ? t('pdf_needs_connection')
    : sync.pending > 0 || sync.syncing
      ? t('pdf_waiting_sync')
      : '';

  return (
    <>
      <section className="flex w-full min-w-0 flex-col gap-4">
        <div className="grid gap-1">
          <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
            {t('signatures')}
          </ItemTitle>
          <ItemDescription>{t('signatures_description')}</ItemDescription>
        </div>
        {!attendees.length ? (
          <ItemTitle className="font-normal text-muted-foreground">{t('no_attendees_yet')}</ItemTitle>
        ) : (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('name')}</TableHead>
                  <TableHead>{t('attendee_role')}</TableHead>
                  <TableHead>{t('signature')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendees.map((attendee, index) => (
                  <TableRow key={attendee.id}>
                    <TableCell>
                      <TableIdentity title={attendee.name || t('name')} />
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{t(CAPACITY_KEY[attendee.capacity])}</TableStack>
                    </TableCell>
                    <TableCell>
                      {attendee.signatureId ? (
                        <TableStatus variant="success">{t('signed')}</TableStatus>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!attendee.name}
                          onClick={() => setSigning(index)}
                        >
                          {t('collect_signature')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </section>
      <section className="flex w-full min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid gap-1">
            <ItemTitle role="heading" aria-level={2} className="text-xs uppercase">
              {t('inspection_term')}
            </ItemTitle>
            <ItemDescription>{t('inspection_term_description')}</ItemDescription>
          </div>
          <Button type="button" variant="outline" disabled={Boolean(waiting)} onClick={() => setPreviewing(true)}>
            <FileText />
            {t('preview_pdf')}
          </Button>
        </div>
        {waiting && <ItemDescription className="line-clamp-none">{waiting}</ItemDescription>}
      </section>
      {signing !== null && (
        <SignatureDialog
          name={form.getValues(`attendees.${signing}.name`)}
          onClose={() => setSigning(null)}
          onConfirm={async (blob) => {
            const signatureId = await onSignature(blob);
            form.setValue(`attendees.${signing}.signatureId`, signatureId, { shouldDirty: true });
            setSigning(null);
          }}
        />
      )}
      {previewing && (
        <PdfPreviewDialog path={path} description={t('inspection_term')} onClose={() => setPreviewing(false)}>
          <Button disabled={downloading === path} onClick={() => download(path)}>
            {t('generate_pdf')}
          </Button>
        </PdfPreviewDialog>
      )}
    </>
  );
}
