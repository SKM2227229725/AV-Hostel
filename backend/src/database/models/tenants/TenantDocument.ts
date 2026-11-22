import { Schema, model, Document, Model, Types } from 'mongoose';

export type TenantDocumentType =
  | 'id_proof'
  | 'college_id'
  | 'admission_letter'
  | 'police_verification'
  | 'agreement'
  | 'other';

export type DocumentVerificationStatus = 'pending' | 'verified' | 'rejected';

/**
 * Authoritative Tenant Document Model adhering to SRS §7.7, §9, §10:
 * Secure private document metadata stored in MongoDB; files stored in Cloudinary authenticated folder.
 */
export interface ITenantDocument extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  propertyId: Types.ObjectId;
  documentType: TenantDocumentType;
  cloudinaryPublicId: string;
  originalFilename?: string;
  format?: string;
  sizeBytes?: number;
  accessMode: 'authenticated';
  verificationStatus: DocumentVerificationStatus;
  rejectionReason?: string;
  uploadedBy: Types.ObjectId;
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const tenantDocumentSchema = new Schema<ITenantDocument>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    documentType: {
      type: String,
      required: true,
      enum: [
        'id_proof',
        'college_id',
        'admission_letter',
        'police_verification',
        'agreement',
        'other',
      ],
      index: true,
    },
    cloudinaryPublicId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    originalFilename: {
      type: String,
      trim: true,
      maxlength: 255,
    },
    format: {
      type: String,
      trim: true,
      maxlength: 20,
    },
    sizeBytes: {
      type: Number,
      min: 0,
    },
    accessMode: {
      type: String,
      required: true,
      enum: ['authenticated'],
      default: 'authenticated',
    },
    verificationStatus: {
      type: String,
      required: true,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'tenantDocuments',
  }
);

// Compound indexes strictly per SRS §9.2
tenantDocumentSchema.index({ tenantId: 1, isDeleted: 1 });
tenantDocumentSchema.index({ propertyId: 1, isDeleted: 1 });
tenantDocumentSchema.index({ tenantId: 1, documentType: 1 });
tenantDocumentSchema.index({ cloudinaryPublicId: 1 });

export const TenantDocumentModel: Model<ITenantDocument> = model<ITenantDocument>(
  'TenantDocument',
  tenantDocumentSchema
);
