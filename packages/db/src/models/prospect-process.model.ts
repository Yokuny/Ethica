import { PROSPECT_STAGES, type ProspectStage, SPECIALTIES, type Specialty } from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';
import {
  type DjenPublicationDocument,
  djenExpertSchema,
  djenLawyerSchema,
  djenPartySchema,
} from './djen-publication.model.js';

// A case seen in the DJEN with the stages its publications reached; one per process number, shared by all offices.
export interface ProspectProcessDocument {
  _id: mongoose.Types.ObjectId;
  processNumber: string;
  court: string;
  orgId: number;
  CourtDivision?: mongoose.Types.ObjectId;
  orgName: string;
  className?: string;
  specialties: Specialty[];
  stages: {
    stage: ProspectStage;
    day: string;
    // Deadline the publication opens (`YYYY-MM-DD`), when it states one.
    closesOn?: string;
    DjenPublication: mongoose.Types.ObjectId;
    cancelled: boolean;
  }[];
  parties: DjenPublicationDocument['parties'];
  lawyers: DjenPublicationDocument['lawyers'];
  experts: DjenPublicationDocument['experts'];
  // Day of the latest publication.
  lastDay: string;
}

const prospectProcessSchema = new Schema<ProspectProcessDocument>({
  processNumber: { type: String, required: true, unique: true },
  court: { type: String, required: true },
  orgId: { type: Number, required: true },
  CourtDivision: { type: Schema.Types.ObjectId, ref: 'CourtDivision' },
  orgName: { type: String, required: true },
  className: { type: String },
  specialties: { type: [{ type: String, enum: SPECIALTIES }], default: [] },
  stages: {
    type: [
      new Schema(
        {
          stage: { type: String, enum: PROSPECT_STAGES, required: true },
          day: { type: String, required: true },
          closesOn: { type: String },
          DjenPublication: { type: Schema.Types.ObjectId, ref: 'DjenPublication', required: true },
          cancelled: { type: Boolean, default: false },
        },
        { _id: false },
      ),
    ],
    default: [],
  },
  parties: { type: [djenPartySchema], default: [] },
  lawyers: { type: [djenLawyerSchema], default: [] },
  experts: { type: [djenExpertSchema], default: [] },
  lastDay: { type: String, required: true },
});

prospectProcessSchema.index({ lastDay: -1 });
prospectProcessSchema.index({ CourtDivision: 1, lastDay: -1 });
prospectProcessSchema.index({ court: 1, orgId: 1 });
prospectProcessSchema.index({ 'experts.keys': 1 });

export const ProspectProcess = mongoose.model<ProspectProcessDocument>('ProspectProcess', prospectProcessSchema);
