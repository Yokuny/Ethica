import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { CustomError } from './error-handler.middleware.js';

// Key by normalized e-mail + IP (synchronous — our version does not need the
// reference's async keyGenerator, which checked the clinic subscription).
const emailAndIpKeyGenerator = (req: Request): string => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'sem-email';
  return `${email}:${ipKeyGenerator(req.ip ?? 'unknown')}`;
};

// The client always gets the same key (`too_many_attempts`); `scope` only
// identifies the limiter in the errorHandler log.
const rejectWithTooManyRequests = (
  scope: string,
  keyGenerator = emailAndIpKeyGenerator,
  limit = 5,
  { windowMs = 15 * 60 * 1000, skipFailedRequests = false } = {},
) => {
  return rateLimit({
    windowMs,
    limit,
    skipFailedRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator,
    handler: (_req, _res, next) => {
      next(new CustomError('too_many_attempts', 429, scope));
    },
  });
};

// FND-14: protects access (AD-155) and invite; both by normalized e-mail + IP.
export const accessKeyRateLimit = rejectWithTooManyRequests('access_key');
// Checking the key and creating the office: a body with the link has no e-mail, so the key is
// mostly the IP — more room than asking for keys. The code itself dies after 5 wrong tries.
export const accessVerifyRateLimit = rejectWithTooManyRequests('access_verify', emailAndIpKeyGenerator, 20);
// APA-02/03: passkey ceremonies have no e-mail in the body — the key is the IP.
export const passkeyRateLimit = rejectWithTooManyRequests('passkey', emailAndIpKeyGenerator, 30);
export const inviteRateLimit = rejectWithTooManyRequests('invite');

// Contact page (AD-249): public, the e-mail of the form is the visitor's to change — the key is the IP alone.
const ipKeyOnly = (req: Request): string => `contact:${ipKeyGenerator(req.ip ?? 'unknown')}`;
export const contactRateLimit = rejectWithTooManyRequests('contact', ipKeyOnly);

// Feedback (AD-354): 10 per person each hour, after `validToken`. A send that failed does not count, so trying
// again never spends the limit.
const feedbackKeyGenerator = (req: Request): string => `feedback:${req.tenantUser?.user ?? 'sem-usuario'}`;
export const feedbackRateLimit = rejectWithTooManyRequests('feedback', feedbackKeyGenerator, 10, {
  windowMs: 60 * 60 * 1000,
  skipFailedRequests: true,
});

// iCal feed (PRZ-03): public route queried by Google/Outlook/Apple servers, which
// share an IP among thousands of subscribers — the key is the link token itself.
// 60 reads per 15 min leave room for any calendar refresh interval.
const feedTokenKeyGenerator = (req: Request): string => `feed:${String(req.params.token ?? 'sem-token')}`;
export const calendarFeedRateLimit = rejectWithTooManyRequests('calendar_feed', feedTokenKeyGenerator, 60);
