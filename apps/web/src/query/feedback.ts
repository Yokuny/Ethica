import type { FeedbackInput } from '@fielddesk/contracts';
import { post } from '../lib/api/client.api.js';

// AD-354: the feedback goes by e-mail to the Ethica and nothing comes back but the confirmation.
export const sendFeedback = (feedback: FeedbackInput) => post<{ sent: boolean }>('/feedback', feedback);
