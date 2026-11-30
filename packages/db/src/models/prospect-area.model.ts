import { BRAZILIAN_STATES, type BrazilianState, SPECIALTIES, type Specialty } from '@ethica/contracts';
import mongoose, { Schema } from 'mongoose';

// The area a person works in the prospecting: a city, a radius around it and the specialties wanted (none = all).
export interface ProspectAreaDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  User: mongoose.Types.ObjectId;
  ibgeCode: number;
  state: BrazilianState;
  city: string;
  location: { lat: number; lng: number };
  radiusKm: number;
  specialties: Specialty[];
  createdAt: Date;
  updatedAt: Date;
}

const prospectAreaSchema = new Schema<ProspectAreaDocument>(
  {
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    User: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ibgeCode: { type: Number, required: true },
    state: { type: String, enum: BRAZILIAN_STATES, required: true },
    city: { type: String, required: true },
    location: { type: new Schema({ lat: Number, lng: Number }, { _id: false }), required: true },
    radiusKm: { type: Number, required: true },
    specialties: { type: [{ type: String, enum: SPECIALTIES }], default: [] },
  },
  { timestamps: true, collection: 'prospect_areas' },
);

prospectAreaSchema.index({ Tenant: 1, User: 1 });

export const ProspectArea = mongoose.model<ProspectAreaDocument>('ProspectArea', prospectAreaSchema);
