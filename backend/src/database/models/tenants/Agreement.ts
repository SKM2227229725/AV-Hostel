import { Schema, model, Document, Model, Types } from 'mongoose';

export type AgreementStatus = 'draft' | 'active' | 'expired' | 'terminated';

/**
 * Authoritative Agreement Model strictly adhering to SRS §9, §9.1 and Table 26:
 * agreements: tenantId, propertyId, documentAssetId, startDate, endDate, status
 */
export interface IAgreement extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  propertyId: Types.ObjectId;
  allocationId?: Types.ObjectId;
  documentAssetId?: string;
  startDate: Date;
  endDate: Date;
  status: AgreementStatus;
  signedAt?: Date;
  termsSummary?: string;
  terminationReason?: string;
  terminatedAt?: Date;
  terminatedBy?: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const agreementSchema = new Schema<IAgreement>(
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
    allocationId: {
      type: Schema.Types.ObjectId,
      ref: 'Allocation',
      index: true,
    },
    documentAssetId: {
      type: String,
      trim: true,
      maxlength: 255,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'active', 'expired', 'terminated'],
      default: 'draft',
      index: true,
    },
    signedAt: {
      type: Date,
    },
    termsSummary: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    terminationReason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    terminatedAt: {
      type: Date,
    },
    terminatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'agreements',
  }
);

// Compound indexes strictly per SRS §9.2 and Table 26
agreementSchema.index({ tenantId: 1, status: 1 });
agreementSchema.index({ propertyId: 1, status: 1 });
agreementSchema.index({ propertyId: 1, createdAt: -1 });
agreementSchema.index({ documentAssetId: 1 }, { sparse: true });

export const AgreementModel: Model<IAgreement> = model<IAgreement>('Agreement', agreementSchema);
