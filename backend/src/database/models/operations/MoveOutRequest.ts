import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type MoveOutStatus =
  | 'requested'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export interface IBankDetailsForRefund {
  accountNumber: string;
  ifscCode: string;
  accountHolderName: string;
  bankName?: string;
}

export interface IMoveOutRequest {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  propertyId: Types.ObjectId;
  allocationId?: Types.ObjectId;
  requestedExitDate: Date;
  noticeDate?: Date;
  reason: string;
  status: MoveOutStatus;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  rejectionReason?: string;
  settlementRef?: string;
  bankDetailsForRefund?: IBankDetailsForRefund;
  actualExitDate?: Date;
  createdBy?: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMoveOutRequestDocument extends Omit<IMoveOutRequest, '_id'>, Document {}

const MoveOutRequestSchema = new Schema<IMoveOutRequestDocument>(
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
    },
    requestedExitDate: {
      type: Date,
      required: true,
    },
    noticeDate: {
      type: Date,
      default: Date.now,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ['requested', 'submitted', 'under_review', 'approved', 'rejected', 'completed', 'cancelled'],
      default: 'submitted',
      required: true,
      index: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    settlementRef: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    bankDetailsForRefund: {
      accountNumber: { type: String, trim: true },
      ifscCode: { type: String, trim: true },
      accountHolderName: { type: String, trim: true },
      bankName: { type: String, trim: true },
    },
    actualExitDate: {
      type: Date,
    },
    createdBy: {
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
    collection: 'moveOutRequests',
  }
);

MoveOutRequestSchema.index({ tenantId: 1, status: 1 });
MoveOutRequestSchema.index({ propertyId: 1, status: 1 });
MoveOutRequestSchema.index({ propertyId: 1, createdAt: -1 });

export const MoveOutRequestModel: Model<IMoveOutRequestDocument> =
  mongoose.models.MoveOutRequest ||
  mongoose.model<IMoveOutRequestDocument>('MoveOutRequest', MoveOutRequestSchema);
