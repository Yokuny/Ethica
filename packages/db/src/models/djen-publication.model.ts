import { PROSPECT_STAGES, type ProspectStage, SPECIALTIES, type Specialty } from '@ethica/contracts';
import mongoose, { Schema } from 'mongoose';

export type DjenSide = 'plaintiff' | 'defendant';
const SIDES: DjenSide[] = ['plaintiff', 'defendant'];

// Sub-documents shared with ProspectProcess.
export const djenPartySchema = new Schema({ name: String, side: { type: String, enum: SIDES } }, { _id: false });
export const djenLawyerSchema = new Schema(
  { name: String, oab: String, state: String, side: { type: String, enum: SIDES } },
  { _id: false },
);
// `keys` are the `personNameKeys` of the name (full, and first + last), filled by the writer; the lists find the expert by them.
export const djenExpertSchema = new Schema(
  { name: String, registration: String, reserve: Boolean, keys: { type: [String], default: [] } },
  { _id: false },
);

export interface DjenPublicationDocument {
  _id: mongoose.Types.ObjectId;
  // Id of the communication at the DJEN; the reading deduplicates by it.
  djenId: number;
  court: string;
  orgId: number;
  orgName: string;
  CourtDivision?: mongoose.Types.ObjectId;
  processNumber: string;
  className?: string;
  // Day the court published it, `YYYY-MM-DD`.
  day: string;
  kind: string;
  // Already cleaned of HTML.
  text: string;
  link?: string;
  certificateHash?: string;
  parties: { name: string; side: DjenSide }[];
  lawyers: { name: string; oab: string; state: string; side?: DjenSide }[];
  stages: ProspectStage[];
  specialties: Specialty[];
  experts: { name: string; registration?: string; reserve: boolean; keys: string[] }[];
  cancelledAt?: Date;
  cancelReason?: string;
}

const djenPublicationSchema = new Schema<DjenPublicationDocument>({
  djenId: { type: Number, required: true, unique: true },
  court: { type: String, required: true },
  orgId: { type: Number, required: true },
  orgName: { type: String, required: true },
  CourtDivision: { type: Schema.Types.ObjectId, ref: 'CourtDivision' },
  processNumber: { type: String, required: true },
  className: { type: String },
  day: { type: String, required: true },
  kind: { type: String, required: true },
  text: { type: String, required: true },
  link: { type: String },
  certificateHash: { type: String },
  parties: { type: [djenPartySchema], default: [] },
  lawyers: { type: [djenLawyerSchema], default: [] },
  stages: { type: [{ type: String, enum: PROSPECT_STAGES }], default: [] },
  specialties: { type: [{ type: String, enum: SPECIALTIES }], default: [] },
  experts: { type: [djenExpertSchema], default: [] },
  cancelledAt: { type: Date },
  cancelReason: { type: String },
});

djenPublicationSchema.index({ processNumber: 1, day: -1 });
djenPublicationSchema.index({ court: 1, day: -1 });
djenPublicationSchema.index({ court: 1, orgId: 1 });
djenPublicationSchema.index({ 'experts.keys': 1, day: -1 });

export const DjenPublication = mongoose.model<DjenPublicationDocument>('DjenPublication', djenPublicationSchema);
