import mongoose, { Schema } from 'mongoose';

// The office's own note on a shared court division: only that office reads it.
export interface CourtDivisionNoteDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  CourtDivision: mongoose.Types.ObjectId;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

const courtDivisionNoteSchema = new Schema<CourtDivisionNoteDocument>(
  {
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    CourtDivision: { type: Schema.Types.ObjectId, ref: 'CourtDivision', required: true },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: true, collection: 'court_division_notes' },
);

courtDivisionNoteSchema.index({ Tenant: 1, CourtDivision: 1 }, { unique: true });

export const CourtDivisionNote = mongoose.model<CourtDivisionNoteDocument>(
  'CourtDivisionNote',
  courtDivisionNoteSchema,
);
