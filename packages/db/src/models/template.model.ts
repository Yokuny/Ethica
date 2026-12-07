import {
  REPORT_LEVEL_MAX,
  REPORT_TYPES,
  type ReportLayout,
  type ReportType,
  TEMPLATE_AREAS,
  type TemplateArea,
} from '@fielddesk/contracts';
import mongoose, { Schema } from 'mongoose';

// Template section (LAU-01): the order is the array order and the number ("2.1") is calculated from the level,
// never stored (AD-126). The texts are HTML sanitized in the API (AD-123).
export interface TemplateSectionDocument {
  _id: mongoose.Types.ObjectId;
  title: string;
  level: number;
  titleOnly: boolean;
  pageBreak: boolean;
  unnumbered: boolean;
  yesText: string;
  noText: string;
}

export interface TemplateDocument {
  _id: mongoose.Types.ObjectId;
  Tenant: mongoose.Types.ObjectId;
  name: string;
  // Specifics of the template (AD-181); missing or empty = none.
  details?: string;
  // Area of practice (AD-204): sphere key, `technical_assistance` or the office's own service type; missing = none.
  area?: TemplateArea;
  type: ReportType;
  sections: TemplateSectionDocument[];
  // Missing = REPORT_LAYOUT_DEFAULT (NLA-06).
  layout?: ReportLayout;
  createdAt: Date;
  updatedAt: Date;
}

const sectionSchema = new Schema<TemplateSectionDocument>({
  title: { type: String, required: true, trim: true },
  level: { type: Number, required: true, min: 1, max: REPORT_LEVEL_MAX },
  titleOnly: { type: Boolean, default: false },
  pageBreak: { type: Boolean, default: false },
  unnumbered: { type: Boolean, default: false },
  yesText: { type: String, default: '' },
  noText: { type: String, default: '' },
});

const templateSchema = new Schema<TemplateDocument>(
  {
    Tenant: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    name: { type: String, required: true, trim: true },
    details: { type: String, trim: true },
    area: { type: String, enum: TEMPLATE_AREAS },
    type: { type: String, enum: REPORT_TYPES, required: true },
    sections: { type: [sectionSchema], default: [] },
    layout: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'templates' },
);

templateSchema.index({ Tenant: 1, type: 1, name: 1 });

export const Template = mongoose.model<TemplateDocument>('Template', templateSchema);
