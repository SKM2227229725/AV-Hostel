import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type InvoiceStatus = 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'void';
export type LineItemCategory = 'rent' | 'maintenance' | 'utility' | 'deposit' | 'other';

export interface ILineItem {
  description: string;
  amountMinor: number;
  category?: LineItemCategory;
}

export interface IInvoice {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  propertyId: Types.ObjectId;
  allocationId?: Types.ObjectId;
  agreementId?: Types.ObjectId;
  invoiceNumber: string;
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
  lineItems: ILineItem[];
  totalMinor: number;
  balanceMinor: number;
  status: InvoiceStatus;
  notes?: string;
  issuedAt?: Date;
  paidAt?: Date;
  voidedAt?: Date;
  voidReason?: string;
  createdBy: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IInvoiceDocument extends Omit<IInvoice, '_id'>, Document {}

const LineItemSchema = new Schema<ILineItem>(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    amountMinor: { type: Number, required: true, min: 0 },
    category: {
      type: String,
      enum: ['rent', 'maintenance', 'utility', 'deposit', 'other'],
      default: 'rent',
    },
  },
  { _id: false }
);

const InvoiceSchema = new Schema<IInvoiceDocument>(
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
      required: false,
    },
    agreementId: {
      type: Schema.Types.ObjectId,
      ref: 'Agreement',
      required: false,
    },
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    lineItems: {
      type: [LineItemSchema],
      required: true,
      validate: [(val: ILineItem[]) => val.length > 0, 'At least one line item is required.'],
    },
    totalMinor: {
      type: Number,
      required: true,
      min: 0,
    },
    balanceMinor: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void'],
      default: 'draft',
      required: true,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    issuedAt: {
      type: Date,
    },
    paidAt: {
      type: Date,
    },
    voidedAt: {
      type: Date,
    },
    voidReason: {
      type: String,
      trim: true,
      maxlength: 500,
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
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'invoices',
  }
);

// Indexes matching SRS §9.2
// invoices.invoiceNumber unique; invoices tenantId + dueDate + status indexed.
InvoiceSchema.index({ tenantId: 1, dueDate: 1, status: 1 });
InvoiceSchema.index({ propertyId: 1, status: 1 });
InvoiceSchema.index({ propertyId: 1, createdAt: -1 });
InvoiceSchema.index({ status: 1, dueDate: 1 });

export const InvoiceModel: Model<IInvoiceDocument> =
  mongoose.models.Invoice || mongoose.model<IInvoiceDocument>('Invoice', InvoiceSchema);
