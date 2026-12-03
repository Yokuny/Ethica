import mongoose, { Schema } from 'mongoose';

// Upload asked by the browser and not confirmed yet (AD-334): its size is already reserved in the office quota.
// The next link request of the office settles the expired ones (deletes the file left over and gives the quota back).
export interface PendingUploadDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  key: string;
  bytes: number;
  mime: string;
  expiresAt: Date;
}

const pendingUploadSchema = new Schema<PendingUploadDocument>({
  Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
  key: { type: String, required: true },
  bytes: { type: Number, required: true },
  mime: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});

pendingUploadSchema.index({ key: 1 }, { unique: true });
pendingUploadSchema.index({ Tenant: 1, expiresAt: 1 });

export const PendingUpload = mongoose.model<PendingUploadDocument>(
  'PendingUpload',
  pendingUploadSchema,
  'pending_uploads',
);
