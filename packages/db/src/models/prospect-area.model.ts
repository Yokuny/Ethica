import {
  AREA_KINDS,
  type AreaKind,
  BRAZILIAN_STATES,
  type BrazilianState,
  SPECIALTIES,
  type Specialty,
} from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';

// The area a person works in the prospecting, by kind: `radius` (a city, its location and the radius around it),
// `state` (the whole state) or `cities` (a list of IBGE municipalities of the state); and the specialties wanted.
export interface ProspectAreaDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  User: mongoose.Types.ObjectId;
  kind: AreaKind;
  state: BrazilianState;
  ibgeCode?: number;
  city?: string;
  location?: { lat: number; lng: number };
  radiusKm?: number;
  ibgeCodes?: number[];
  specialties: Specialty[];
  createdAt: Date;
  updatedAt: Date;
}

const prospectAreaSchema = new Schema<ProspectAreaDocument>(
  {
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    User: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: AREA_KINDS, required: true },
    state: { type: String, enum: BRAZILIAN_STATES, required: true },
    ibgeCode: Number,
    city: String,
    location: { type: new Schema({ lat: Number, lng: Number }, { _id: false }) },
    radiusKm: Number,
    ibgeCodes: { type: [Number], default: undefined },
    specialties: { type: [{ type: String, enum: SPECIALTIES }], required: true },
  },
  { timestamps: true, collection: 'prospect_areas' },
);

prospectAreaSchema.index({ Tenant: 1, User: 1 });

export const ProspectArea = mongoose.model<ProspectAreaDocument>('ProspectArea', prospectAreaSchema);
