import type { NotificationPreferenceTopic } from '@fielddesk/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Checkbox } from '@/components/checkbox.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { preferencesQuery, updatePreferencesMutation } from '@/query/preferences.js';
import { currentPushSubscription, pushPublicKey, pushSupported, turnPushOff, turnPushOn } from '@/query/push.js';
import { can, sessionQuery } from '@/query/session.js';

// CNT-05: each person chooses which notifications reach them by e-mail (everything starts on). The
// finance line only shows for whoever sees finance (D5); court and suggestions come with the automation.
export function AccountNotifications() {
  const queryClient = useQueryClient();
  const query = useQuery(preferencesQuery);
  const session = useQuery(sessionQuery).data;
  const mutation = useMutation(updatePreferencesMutation(queryClient));

  if (query.isLoading || !query.data) return <DefaultLoading />;
  const topics: { topic: NotificationPreferenceTopic; label: string }[] = [
    { topic: 'deadlines', label: t('deadline_email_alert') },
    ...(session && can(session, 'finance', 'view')
      ? [{ topic: 'finance' as const, label: t('finance_email_alert') }]
      : []),
  ];

  return (
    <div className="grid gap-3">
      {topics.map(({ topic, label }) => (
        <Checkbox
          key={topic}
          label={label}
          checked={query.data.notifications[topic].email}
          disabled={mutation.isPending}
          onCheckedChange={(checked) =>
            mutation.mutate(
              { notifications: { [topic]: { email: checked } } },
              { onError: (error: Error) => toast.error(error.message) },
            )
          }
        />
      ))}
      <DevicePush />
    </div>
  );
}

// AVS-03: push on this device (each browser turns it on itself); hidden without browser support or VAPID key.
function DevicePush() {
  const key = useQuery({ queryKey: ['push', 'key'], queryFn: pushPublicKey, enabled: pushSupported() });
  const [on, setOn] = useState<boolean>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void currentPushSubscription().then((subscription) => setOn(Boolean(subscription)));
  }, []);

  if (!pushSupported() || !key.data || on === undefined) return null;
  const publicKey = key.data;

  const toggle = async (checked: boolean) => {
    setBusy(true);
    try {
      if (!checked) {
        await turnPushOff();
        setOn(false);
      } else if ((await turnPushOn(publicKey)) === 'denied') {
        toast.error(t('push_denied'));
      } else {
        setOn(true);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('action_error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Checkbox
      label={t('push_device')}
      checked={on}
      disabled={busy}
      onCheckedChange={(checked) => void toggle(checked)}
    />
  );
}
