import { useEffect, useState } from 'react';
import { FeedbackDialog, type FeedbackDraft } from '@/components/feedback-dialog.js';
import { FEEDBACK_OPEN_EVENT } from '@/lib/helpers/toast.helper.js';

// "Enviar erro" of a toast (AD-357): the toast lives outside the route tree, so it raises a browser event and the
// signed-in layout opens the feedback dialog here, with the failure data already in.
export function FailureFeedback() {
  const [draft, setDraft] = useState<FeedbackDraft>();

  useEffect(() => {
    const open = (event: Event) => setDraft({ type: 'problem', error: (event as CustomEvent).detail });
    window.addEventListener(FEEDBACK_OPEN_EVENT, open);
    return () => window.removeEventListener(FEEDBACK_OPEN_EVENT, open);
  }, []);

  return draft ? <FeedbackDialog draft={draft} onClose={() => setDraft(undefined)} /> : null;
}
