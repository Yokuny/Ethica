import { registerAgendaSubscriber } from './agenda.subscriber.js';
import { registerAutomationSubscriber } from './automation.subscriber.js';
import { registerDocumentsSubscriber } from './documents.subscriber.js';
import { registerFinanceSubscriber } from './finance.subscriber.js';
import { registerNotificationsSubscriber } from './notifications.subscriber.js';
import { registerProspectingSubscriber } from './prospecting.subscriber.js';

// buildApp() runs several times in the same process (tests), so registration is
// idempotent — each handler runs only once per emit.
let registered = false;

export const registerAllSubscribers = (): void => {
  if (registered) return;
  registered = true;
  registerFinanceSubscriber();
  registerDocumentsSubscriber();
  registerAgendaSubscriber();
  registerNotificationsSubscriber();
  registerProspectingSubscriber();
  registerAutomationSubscriber();
};
