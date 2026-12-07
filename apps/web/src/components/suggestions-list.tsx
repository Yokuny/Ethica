import { type RejectSuggestion, rejectSuggestionSchema } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Form } from '@fielddesk/ui/components/form';
import { Tooltip, TooltipContent, TooltipTrigger } from '@fielddesk/ui/components/tooltip';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormDialog } from '@/components/form-dialog.js';
import { TextareaField } from '@/components/form-fields.js';
import { SuggestionReceiptDialog } from '@/components/suggestion-receipt-dialog.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { decideSuggestionMutation, type NotificationRecord } from '@/query/notification.js';
import { can, sessionQuery } from '@/query/session.js';

// "Rejeitar" and "Aprovar" of a pending suggestion (AD-268): nothing changes before it, and only whoever changes
// the module of the suggestion sees them (D5). The receipt asks the income and the amount first (AD-269). In a table
// (`icons`) they are icons with the action in the tooltip. Rejecting asks an optional reason: the quality of each rule.
export function SuggestionActions({ suggestion, icons = false }: { suggestion: NotificationRecord; icons?: boolean }) {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery).data;
  const [receipt, setReceipt] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const mutation = useMutation(decideSuggestionMutation(queryClient));
  if (!session || !can(session, suggestion.module, 'update')) return null;

  const decide = (decision: 'accept' | 'reject', reason?: string) =>
    mutation.mutate(
      { id: suggestion.id, decision, data: reason ? { reason } : undefined },
      {
        onSuccess: (result) => {
          setRejecting(false);
          toast.success(
            t(
              result.status === 'superseded'
                ? 'suggestion_already_applied'
                : decision === 'accept'
                  ? 'suggestion_applied'
                  : 'suggestion_rejected',
            ),
          );
        },
        onError: (error: Error) => toast.error(error.message),
      },
    );

  const approve = () =>
    suggestion.proposal?.target === 'transaction_installment' ? setReceipt(true) : decide('accept');

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {icons ? (
        <>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('reject')}
                  disabled={mutation.isPending}
                  onClick={() => setRejecting(true)}
                />
              }
            >
              <X />
            </TooltipTrigger>
            <TooltipContent>{t('reject')}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('approve')}
                  disabled={mutation.isPending}
                  onClick={approve}
                />
              }
            >
              <Check />
            </TooltipTrigger>
            <TooltipContent>{t('approve')}</TooltipContent>
          </Tooltip>
        </>
      ) : (
        <>
          <Button variant="outline" size="sm" disabled={mutation.isPending} onClick={() => setRejecting(true)}>
            {t('reject')}
          </Button>
          <Button size="sm" disabled={mutation.isPending} onClick={approve}>
            {t('approve')}
          </Button>
        </>
      )}
      {receipt && <SuggestionReceiptDialog suggestion={suggestion} onClose={() => setReceipt(false)} />}
      {rejecting && (
        <RejectDialog
          pending={mutation.isPending}
          onReject={(reason) => decide('reject', reason)}
          onClose={() => setRejecting(false)}
        />
      )}
    </div>
  );
}

function RejectDialog({
  pending,
  onReject,
  onClose,
}: {
  pending: boolean;
  onReject: (reason?: string) => void;
  onClose: () => void;
}) {
  const form = useForm<RejectSuggestion>({
    resolver: zodResolver(rejectSuggestionSchema),
    defaultValues: { reason: '' },
  });
  const onSubmit = form.handleSubmit(({ reason }) => onReject(reason || undefined));

  return (
    <FormDialog title={t('reject')} description={t('reject_reason_help')} size="sm" onClose={onClose}>
      <Form {...form}>
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <TextareaField
            control={form.control}
            name="reason"
            label={t('reason')}
            placeholder={t('reason_placeholder')}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {t('reject')}
            </Button>
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
