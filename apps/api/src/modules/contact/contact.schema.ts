import type { MailProvider } from '@fielddesk/mail';

export type { ContactMessage, ContactSubject } from '@fielddesk/contracts';
export { contactMessageSchema } from '@fielddesk/contracts';

// `inbox` absent = CONTACT_EMAIL not configured: sending answers `contact_not_configured`.
export type ContactRouterDeps = { mailProvider: MailProvider; inbox?: string };
