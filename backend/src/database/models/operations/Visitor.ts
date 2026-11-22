import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type VisitorStatus = 'expected' | 'checked_in' | 'checked_out' | 'rejected' | 'cancelled';

export interface IVisitor {
  _id: Types.ObjectId;
  propertyId: Types.ObjectId;
  tenantId: Types.ObjectId;
  visitorName: string;
  visitorPhone?: string;
  contactNumber?: string;
  relationship?: string;
  purpose: string;
  idProofType?: string;
  idProofNumber?: string;
  inAt: Date;
  outAt?: Date;
  status: VisitorStatus;
  approvedBy?: Types.ObjectId;
  createdBy: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  notes?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IVisitorDocument extends Omit<IVisitor, '_id'>, Document {}

const VisitorSchema = new Schema<IVisitorDocument>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    visitorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    visitorPhone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    contactNumber: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    relationship: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    idProofType: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    idProofNumber: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    inAt: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    outAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['expected', 'checked_in', 'checked_out', 'rejected', 'cancelled'],
      default: 'expected',
      required: true,
      index: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'visitors',
  }
);

VisitorSchema.index({ propertyId: 1, inAt: -1 });
VisitorSchema.index({ tenantId: 1, inAt: -1 });
VisitorSchema.index({ propertyId: 1, status: 1 });

export const VisitorModel: Model<IVisitorDocument> =
  mongoose.models.Visitor || mongoose.model<IVisitorDocument>('Visitor', VisitorSchema);
