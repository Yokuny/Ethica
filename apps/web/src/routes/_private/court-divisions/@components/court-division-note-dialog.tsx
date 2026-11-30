import { Button } from '@ethica/ui/components/button';
import { ItemDescription } from '@ethica/ui/components/item';
import { Textarea } from '@ethica/ui/components/textarea';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormDialog } from '@/components/form-dialog.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type CourtDivisionRecord, saveCourtDivisionNoteMutation } from '@/query/court-division.js';

// The office's own note on the division: private to the office and saved on its own, apart from the shared fields.
export function CourtDivisionNoteDialog({ division, onClose }: { division: CourtDivisionRecord; onClose: () => void }) {
  const mutation = useMutation(saveCourtDivisionNoteMutation(useQueryClient()));
  const [text, setText] = useState(division.note ?? '');

  return (
    <FormDialog title={t('office_note')} description={division.name} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate({ id: division.id, text: text.trim() }, { onSuccess: onClose });
        }}
      >
        <Textarea
          value={text}
          maxLength={1000}
          placeholder={t('court_division_notes_placeholder')}
          onChange={(event) => setText(event.target.value)}
        />
        {mutation.error && (
          <ItemDescription role="alert" className="text-destructive line-clamp-none">
            {mutation.error.message}
          </ItemDescription>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
