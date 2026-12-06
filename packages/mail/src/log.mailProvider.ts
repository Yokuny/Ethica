import type { MailProvider } from './mailProvider.type.js';

// Dev/test implementation: never actually sends, always "sent: true" and
// records it in the structured log. An attachment is logged by name and size, never by content.
export const createLogMailProvider = (): MailProvider => ({
  send: async (to, subject, body, options) => {
    console.log(
      JSON.stringify({
        event: 'mail.log_send',
        to,
        subject,
        body,
        replyTo: options?.replyTo,
        attachments: options?.attachments?.map(({ filename, content }) => ({ filename, bytes: content.length })),
      }),
    );
    return { sent: true };
  },
});
