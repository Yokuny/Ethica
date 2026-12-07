import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { cancelInviteMutation, type PendingInvite, resendInviteMutation } from '../@query/user-directory.js';

// MEM-03: invites not yet accepted, under the team; only shown when there is one.
function InviteRow({ invite }: { invite: PendingInvite }) {
  const queryClient = useQueryClient();
  const [canceling, setCanceling] = useState(false);
  const resend = useMutation({
    ...resendInviteMutation(queryClient),
    onSuccess: (message) => (message ? toast.warning(message) : toast.success(t('invitation_sent'))),
    onError: (error) => toast.error(error.message),
  });
  const cancel = useMutation({
    ...cancelInviteMutation(queryClient),
    onSuccess: () => {
      toast.success(t('saved_successfully'));
      setCanceling(false);
    },
  });
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <ItemTitle className="truncate">{invite.email}</ItemTitle>
        <ItemDescription>
          {t(invite.role)} · {t('billing_valid_until')} {formatDate(invite.expiresAt)}
        </ItemDescription>
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={resend.isPending}
          onClick={() => resend.mutate(invite)}
        >
          {t('resend')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setCanceling(true)}>
          {t('cancel_invite')}
        </Button>
      </div>
      {canceling && (
        <ConfirmDialog
          title={t('cancel_invite_question')}
          description={`${invite.email} — ${t('cancel_invite_description')}`}
          confirmLabel={t('cancel_invite')}
          pending={cancel.isPending}
          errorMessage={cancel.error?.message}
          onConfirm={() => cancel.mutate(invite.id)}
          onClose={() => setCanceling(false)}
        />
      )}
    </li>
  );
}

export function PendingInvites({ invites }: { invites: PendingInvite[] }) {
  if (invites.length === 0) return null;
  return (
    <section className="mt-12 border-t pt-6">
      <ItemTitle className="text-lg tracking-tight">{t('pending_invites')}</ItemTitle>
      <ul className="mt-2 divide-y">
        {invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} />
        ))}
      </ul>
    </section>
  );
}
