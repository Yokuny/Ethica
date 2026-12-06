import { toast as sonner } from 'sonner';
import { systemFailureOf } from '../api/system-failure.js';
import { t } from './translate.helper.js';

// The toast of the app (AD-357): the `sonner` one, except that an error the HTTP client marked as a system failure
// gets "Enviar erro", which opens the feedback dialog with the failure data (AD-354). The `Toaster` lives outside the
// route tree, so the button raises a browser event the signed-in layout listens to; outside it (`data-app-experience`
// absent) there is no feedback and no button.
export const FEEDBACK_OPEN_EVENT = 'feedback:open';

const error: typeof sonner.error = (...args) => {
  const [message, data] = args;
  const failure = typeof message === 'string' ? systemFailureOf(message) : undefined;
  if (!failure || !document.querySelector('[data-app-experience]')) return sonner.error(...args);
  return sonner.error(message, {
    ...data,
    action: {
      label: t('send_error'),
      onClick: () => window.dispatchEvent(new CustomEvent(FEEDBACK_OPEN_EVENT, { detail: failure })),
    },
  });
};

export const toast = { ...sonner, error };
