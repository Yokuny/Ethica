import { z } from 'zod';

// AD-354: what a signed-in person reports from the "…" menu of a page. It goes by e-mail to the Field Desk and is not
// stored. Who sent it and the office are read from the session on the server, so they have no field here.
export const FEEDBACK_TYPES = ['problem', 'suggestion'] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_DESCRIPTION_MIN = 10;
export const FEEDBACK_DESCRIPTION_MAX = 5000;
export const FEEDBACK_IMAGE_LIMIT = 3;
export const FEEDBACK_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const FEEDBACK_IMAGE_TYPES = ['image/png', 'image/jpeg'] as const;

export const feedbackSchema = z
  .object({
    type: z.enum(FEEDBACK_TYPES),
    description: z.string().trim().max(FEEDBACK_DESCRIPTION_MAX),
    // The screen and the device, read by the browser when the dialog opens.
    context: z
      .object({
        url: z.string().max(2000),
        userAgent: z.string().max(500),
        screen: z.string().max(20),
        theme: z.string().max(20),
        textSize: z.string().max(20),
        version: z.string().max(40),
      })
      .strict(),
    // The system failure that opened the dialog: never the content sent or received in the call.
    error: z
      .object({
        message: z.string().max(500),
        call: z.string().max(300).optional(),
        status: z.number().int().optional(),
      })
      .strict()
      .optional(),
    images: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(120),
            mime: z.enum(FEEDBACK_IMAGE_TYPES),
            // Base64 of the file; the decoded size is checked on the server.
            content: z.base64().max(Math.ceil(FEEDBACK_IMAGE_MAX_BYTES / 3) * 4),
          })
          .strict(),
      )
      .max(FEEDBACK_IMAGE_LIMIT)
      .default([]),
  })
  .strict()
  // The description is optional only when a system failure already says what happened.
  .refine((feedback) => feedback.error !== undefined || feedback.description.length >= FEEDBACK_DESCRIPTION_MIN, {
    path: ['description'],
    message: 'Descreva em pelo menos 10 caracteres.',
  });
export type Feedback = z.infer<typeof feedbackSchema>;
export type FeedbackInput = z.input<typeof feedbackSchema>;
