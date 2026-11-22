import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type DepositStatus = 'held' | 'partially_refunded' | 'refunded' | 'forfeited' | 'settled';

export interface IDepositDeduction {
  deductionId: string;
  reason: string;
  amountMinor: number;
  evidenceAssetId?: string;
  deductedAt: Date;
  recordedBy: Types.ObjectId;
}

export interface IDeposit {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  propertyId: Types.ObjectId;
  allocationId?: Types.ObjectId;
  agreementId?: Types.ObjectId;
  bookingId?: Types.ObjectId;
  amountMinor: number;
  status: DepositStatus;
  deductions: IDepositDeduction[];
  totalDeductionsMinor: number;
  refundedAmountMinor: number;
  settlementDate?: Date;
  settlementNotes?: string;
  settledBy?: Types.ObjectId;
  evidenceRefs: string[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDepositDocument extends Omit<IDeposit, '_id'>, Document {}

const DepositDeductionSchema = new Schema<IDepositDeduction>(
  {
    deductionId: { type: String, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    amountMinor: { type: Number, required: true, min: 1 },
    evidenceAssetId: { type: String, trim: true },
    deductedAt: { type: Date, default: Date.now, required: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
);

const DepositSchema = new Schema<IDepositDocument>(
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
    agreementId: {
      type: Schema.Types.ObjectId,
      ref: 'Agreement',
    },
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['held', 'partially_refunded', 'refunded', 'forfeited', 'settled'],
      default: 'held',
      required: true,
      index: true,
    },
    deductions: {
      type: [DepositDeductionSchema],
      default: [],
    },
    totalDeductionsMinor: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundedAmountMinor: {
      type: Number,
      default: 0,
      min: 0,
    },
    settlementDate: {
      type: Date,
    },
    settlementNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    settledBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    evidenceRefs: {
      type: [String],
      default: [],
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'deposits',
  }
);

// Indexes matching SRS §9:
// deposits: tenantId, propertyId, amountMinor, status, deductions, settlementDate, evidenceRefs
DepositSchema.index({ tenantId: 1, status: 1 });
DepositSchema.index({ propertyId: 1, status: 1 });
DepositSchema.index({ propertyId: 1, createdAt: -1 });

export const DepositModel: Model<IDepositDocument> =
  mongoose.models.Deposit || mongoose.model<IDepositDocument>('Deposit', DepositSchema);
