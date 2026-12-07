import { COURT_DIVISION_SUGGESTION_FIELDS, type CourtDivisionSuggestionField } from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';
import { COURT_DIVISION_COLLATION } from './court-division.model.js';

// A value suggested for a field of a shared court division (AD-321). Without Tenant it is the value that was
// already there (system origin). One vote per office; score = correct − wrong; the winner is written on the division.
export interface CourtDivisionSuggestionDocument {
  _id: mongoose.Types.ObjectId;
  CourtDivision: mongoose.Types.ObjectId;
  field: CourtDivisionSuggestionField;
  // Empty means "no value" for an optional field.
  value: string;
  Tenant?: mongoose.Types.ObjectId;
  votes: { Tenant: mongoose.Types.ObjectId; correct: boolean }[];
  score: number;
  createdAt: Date;
}

const courtDivisionSuggestionSchema = new Schema<CourtDivisionSuggestionDocument>(
  {
    CourtDivision: { type: Schema.Types.ObjectId, ref: 'CourtDivision', required: true },
    field: { type: String, enum: COURT_DIVISION_SUGGESTION_FIELDS, required: true },
    value: { type: String, default: '' },
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant' },
    votes: {
      type: [
        new Schema(
          { Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true }, correct: Boolean },
          { _id: false },
        ),
      ],
      default: [],
    },
    score: { type: Number, default: 0 },
    // Set by hand: the system value takes the division's own date, older than any suggestion.
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'court_division_suggestions' },
);

courtDivisionSuggestionSchema.index(
  { CourtDivision: 1, field: 1, value: 1 },
  { unique: true, collation: COURT_DIVISION_COLLATION },
);

export const CourtDivisionSuggestion = mongoose.model<CourtDivisionSuggestionDocument>(
  'CourtDivisionSuggestion',
  courtDivisionSuggestionSchema,
);
