import type { MailProvider } from '@fielddesk/mail';
import type { RequestHandler } from 'express';

export type { Feedback, FeedbackType } from '@fielddesk/contracts';
export { feedbackSchema } from '@fielddesk/contracts';

// `inbox` absent = ADMIN_EMAIL not configured: sending answers `contact_not_configured`.
export type FeedbackRouterDeps = { validToken: RequestHandler; mailProvider: MailProvider; inbox?: string };
