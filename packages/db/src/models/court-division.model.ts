import { BRAZILIAN_STATES, type BrazilianState, COURTTYPES, type CourtType } from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';

// Court division (vara), one record shared by all offices; each office's own note lives in CourtDivisionNote.
export interface CourtDivisionDocument {
  _id: mongoose.Types.ObjectId;
  courtType: CourtType;
  name: string;
  court?: string;
  state: BrazilianState;
  city: string;
  address?: string;
  phones?: string;
  email?: string;
  virtualDesk?: string;
  ibgeCode?: number;
  location?: { lat: number; lng: number };
  djenOrgIds: number[];
  createdAt: Date;
  updatedAt: Date;
}

// Portuguese, ignoring case and accents: "São Paulo" = "sao paulo".
export const COURT_DIVISION_COLLATION = { locale: 'pt', strength: 1 } as const;

const courtDivisionSchema = new Schema<CourtDivisionDocument>(
  {
    courtType: { type: String, enum: COURTTYPES, required: true },
    name: { type: String, required: true, trim: true },
    court: { type: String, trim: true },
    state: { type: String, enum: BRAZILIAN_STATES, required: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    phones: { type: String, trim: true },
    email: { type: String, trim: true },
    virtualDesk: { type: String, trim: true },
    ibgeCode: { type: Number },
    location: { type: new Schema({ lat: Number, lng: Number }, { _id: false }) },
    djenOrgIds: { type: [Number], default: [] },
  },
  { timestamps: true, collection: 'court_divisions' },
);

// The same division in the same city is registered once for everybody (spreadsheet import skips it).
courtDivisionSchema.index({ state: 1, city: 1, name: 1 }, { unique: true, collation: COURT_DIVISION_COLLATION });
// Resolves the organ id of a DJEN publication to its division.
courtDivisionSchema.index({ djenOrgIds: 1 });
// Divisions inside the municipalities of a prospecting area.
courtDivisionSchema.index({ ibgeCode: 1 });

export const CourtDivision = mongoose.model<CourtDivisionDocument>('CourtDivision', courtDivisionSchema);
