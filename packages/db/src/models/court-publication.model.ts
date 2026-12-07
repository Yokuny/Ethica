import mongoose, { Schema } from 'mongoose';

// Publication of a tracked process in the DJEN (AD-360), read by its number: public data of the CNJ, the same for
// every office, so it is NOT tenant scoped, like the CourtProcess (AD-271). Apart from the DjenPublication, which
// belongs to the prospecting reading and leaves with its retention (AD-326).
export interface CourtPublicationDocument {
  _id: mongoose.Types.ObjectId;
  // Id of the communication at the DJEN; the reading deduplicates by it.
  djenId: number;
  // CNJ mask, as the cases keep it.
  processNumber: string;
  // Day the court published it, `YYYY-MM-DD`.
  day: string;
  kind: string;
  orgName?: string;
  // Where the act starts, cut short; `text` is the whole publication, already cleaned of HTML.
  summary: string;
  text: string;
  link?: string;
}

const courtPublicationSchema = new Schema<CourtPublicationDocument>({
  djenId: { type: Number, required: true, unique: true },
  processNumber: { type: String, required: true },
  day: { type: String, required: true },
  kind: { type: String, required: true },
  orgName: { type: String },
  summary: { type: String, required: true },
  text: { type: String, required: true },
  link: { type: String },
});

courtPublicationSchema.index({ processNumber: 1, day: -1 });

export const CourtPublication = mongoose.model<CourtPublicationDocument>('CourtPublication', courtPublicationSchema);
