import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type SupportTicketCategory =
  | 'booking'
  | 'payment'
  | 'onboarding'
  | 'verification'
  | 'technical'
  | 'general';

export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed' | 'cancelled';

export interface ISupportTicket {
  _id: Types.ObjectId;
  ticketNumber: string;
  createdBy: Types.ObjectId;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  assignedTo?: Types.ObjectId;
  scope?: string; // propertyId, city name, or 'platform'
  resolutionNotes?: string;
  internalNotes?: string;
  resolvedAt?: Date;
  resolvedBy?: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISupportTicketDocument extends Omit<ISupportTicket, '_id'>, Document {}

const SupportTicketSchema = new Schema<ISupportTicketDocument>(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    category: {
      type: String,
      enum: ['booking', 'payment', 'onboarding', 'verification', 'technical', 'general'],
      default: 'general',
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved', 'closed', 'cancelled'],
      default: 'open',
      required: true,
      index: true,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    scope: {
      type: String,
      trim: true,
      index: true,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    internalNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    resolvedAt: {
      type: Date,
    },
    resolvedBy: {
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
    collection: 'supportTickets',
  }
);

SupportTicketSchema.index({ createdBy: 1, status: 1 });
SupportTicketSchema.index({ assignedTo: 1, status: 1 });
SupportTicketSchema.index({ scope: 1, status: 1 });
SupportTicketSchema.index({ createdAt: -1 });

export const SupportTicketModel: Model<ISupportTicketDocument> =
  mongoose.models.SupportTicket ||
  mongoose.model<ISupportTicketDocument>('SupportTicket', SupportTicketSchema);
