import {
  LEAD_STATUSES,
  type LeadStatus,
  PROSPECT_STAGES,
  type ProspectStage,
  SIDES,
  type Side,
  SPECIALTIES,
  type Specialty,
} from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';

// A process the office took interest in, from the first look to becoming a service (`Case`) or being discarded.
export interface LeadDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  processNumber: string;
  status: LeadStatus;
  // Who answers for it.
  User?: mongoose.Types.ObjectId;
  notes?: string;
  proposalCents?: number;
  // Day to get back to it, `YYYY-MM-DD`.
  followUpOn?: string;
  specialty?: Specialty;
  stage?: ProspectStage;
  client?: Side;
  Case?: mongoose.Types.ObjectId;
  discardedAt?: Date;
  closedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const leadSchema = new Schema<LeadDocument>(
  {
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    processNumber: { type: String, required: true },
    status: { type: String, enum: LEAD_STATUSES, required: true, default: 'new' },
    User: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
    proposalCents: { type: Number },
    followUpOn: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    specialty: { type: String, enum: SPECIALTIES },
    stage: { type: String, enum: PROSPECT_STAGES },
    client: { type: String, enum: SIDES },
    Case: { type: Schema.Types.ObjectId, ref: 'Case' },
    discardedAt: { type: Date },
    closedAt: { type: Date },
  },
  { timestamps: true },
);

leadSchema.index({ Tenant: 1, processNumber: 1 }, { unique: true });
leadSchema.index({ status: 1, discardedAt: 1 });
// The worker's retention looks up the leads of a process in every office.
leadSchema.index({ processNumber: 1 });

export const Lead = mongoose.model<LeadDocument>('Lead', leadSchema);
