import mongoose, { Schema } from 'mongoose';

export const DJEN_READ_STATUSES = ['done', 'failed', 'unavailable', 'blocked'] as const;

// What the DJEN reading did for one day of publications, one entry per court (each court and day is one worker job):
// publications read and kept, whether the cap was hit and how many kept ones matched no CourtDivision. `failed` =
// an unexpected error; `unavailable` = the DJEN kept failing after the retries (429, 5xx, network); `blocked` = the
// DJEN refused the IP (403 from abroad). A day without a `done` entry for a court is planned again the next day while
// it is inside the 15-day window.
export interface DjenReadDayDocument {
  _id: mongoose.Types.ObjectId;
  // `YYYY-MM-DD` of the publications read.
  day: string;
  courts: {
    court: string;
    status: (typeof DJEN_READ_STATUSES)[number];
    read: number;
    kept: number;
    capped: boolean;
    withoutDivision: number;
    readAt: Date;
  }[];
}

const djenReadDaySchema = new Schema<DjenReadDayDocument>({
  day: { type: String, required: true, unique: true },
  courts: {
    type: [
      new Schema(
        {
          court: { type: String, required: true },
          status: { type: String, enum: DJEN_READ_STATUSES, required: true },
          read: { type: Number, default: 0 },
          kept: { type: Number, default: 0 },
          capped: { type: Boolean, default: false },
          withoutDivision: { type: Number, default: 0 },
          readAt: { type: Date, required: true },
        },
        { _id: false },
      ),
    ],
    default: [],
  },
});

export const DjenReadDay = mongoose.model<DjenReadDayDocument>('DjenReadDay', djenReadDaySchema);
