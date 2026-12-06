import type { MailProvider } from '@ethica/mail';
import type { RequestHandler } from 'express';

export type { Feedback, FeedbackType } from '@ethica/contracts';
export { feedbackSchema } from '@ethica/contracts';

// `inbox` absent = ADMIN_EMAIL not configured: sending answers `contact_not_configured`.
export type FeedbackRouterDeps = { validToken: RequestHandler; mailProvider: MailProvider; inbox?: string };
