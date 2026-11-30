import mongoose, { Schema } from 'mongoose';

export const DJEN_READ_STATUSES = ['done', 'partial', 'blocked'] as const;

// What the daily DJEN reading did on one day: per court, publications read and kept, whether the cap was hit and
// whether the court gave up after the retries. `blocked` = the DJEN refused the run (403 from abroad); `partial` =
// some court failed or was capped.
export interface DjenReadDayDocument {
  _id: mongoose.Types.ObjectId;
  // `YYYY-MM-DD` of the publications read.
  day: string;
  status: (typeof DJEN_READ_STATUSES)[number];
  courts: { court: string; read: number; kept: number; capped: boolean; failed: boolean }[];
  // Kept publications whose organ matched no CourtDivision.
  withoutDivision: number;
  startedAt: Date;
  finishedAt?: Date;
}

const djenReadDaySchema = new Schema<DjenReadDayDocument>({
  day: { type: String, required: true, unique: true },
  status: { type: String, enum: DJEN_READ_STATUSES, required: true },
  courts: {
    type: [
      new Schema(
        {
          court: String,
          read: { type: Number, default: 0 },
          kept: { type: Number, default: 0 },
          capped: Boolean,
          failed: Boolean,
        },
        { _id: false },
      ),
    ],
    default: [],
  },
  withoutDivision: { type: Number, default: 0 },
  startedAt: { type: Date, required: true },
  finishedAt: { type: Date },
});

export const DjenReadDay = mongoose.model<DjenReadDayDocument>('DjenReadDay', djenReadDaySchema);
