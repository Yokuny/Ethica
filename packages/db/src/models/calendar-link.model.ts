import { CALENDAR_LINK_STATUS, type CalendarLinkStatus } from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';
import type { EncryptedSecret } from '../crypto.helper.js';

// Link of a person to their Google Calendar (GAG-01, AD-373). Owner: the `agenda` module of the api; the worker
// keeps the "Field Desk" calendar of the person in step with the agenda of the office by comparing what should be
// there with `sent`, what was already sent.
export type CalendarLinkSentEvent = { hash: string; htmlLink: string };

export interface CalendarLinkDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  User: mongoose.Types.ObjectId;
  // Google account (`sub` of the id_token): tells the same account from another on a new link.
  googleSub: string;
  // Only to show on the screen.
  googleEmail: string;
  // Refresh token encrypted with `SECRET_ENC_KEY` (crypto.helper.ts).
  refreshToken: EncryptedSecret;
  // Set when the worker creates the calendar.
  calendarId?: string;
  status: CalendarLinkStatus;
  // Event id (`calendarEventId`) → SHA-256 of the body sent and its link in Google; each item is a `$set` of one key.
  sent: Record<string, CalendarLinkSentEvent>;
  // A change not sent yet.
  pendingSince?: Date;
  // Last sending that finished.
  lastSyncAt?: Date;
  // One sending per link at a time.
  lockedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const calendarLinkSchema = new Schema<CalendarLinkDocument>(
  {
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    User: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    googleSub: { type: String, required: true },
    googleEmail: { type: String, required: true },
    refreshToken: {
      type: new Schema<EncryptedSecret>(
        {
          ciphertext: { type: String, required: true },
          iv: { type: String, required: true },
          authTag: { type: String, required: true },
        },
        { _id: false },
      ),
      required: true,
    },
    calendarId: { type: String },
    status: { type: String, enum: CALENDAR_LINK_STATUS, default: 'active', required: true },
    sent: { type: Schema.Types.Mixed, default: {} },
    pendingSince: { type: Date },
    lastSyncAt: { type: Date },
    lockedUntil: { type: Date },
  },
  // minimize: false keeps the empty `sent`, so a new link reads `{}`.
  { timestamps: true, minimize: false },
);

calendarLinkSchema.index({ Tenant: 1, status: 1 });
calendarLinkSchema.index({ googleSub: 1 });
// One live link per person; the `unlinking` ones wait for the worker cleanup. `$in` in the filter: MongoDB 6 or newer.
calendarLinkSchema.index(
  { User: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['active', 'disconnected'] } } },
);

export const CalendarLink = mongoose.model<CalendarLinkDocument>('CalendarLink', calendarLinkSchema);
