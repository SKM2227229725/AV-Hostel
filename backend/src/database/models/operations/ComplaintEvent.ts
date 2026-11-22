import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type ComplaintEventType =
  | 'created'
  | 'assigned'
  | 'status_changed'
  | 'note_added'
  | 'resolved'
  | 'closed'
  | 'reopened';

export interface IComplaintEvent {
  _id: Types.ObjectId;
  complaintId: Types.ObjectId;
  fromStatus?: string;
  toStatus?: string;
  eventType: ComplaintEventType;
  actorId: Types.ObjectId;
  actorRole: string;
  note?: string;
  occurredAt: Date;
}

export interface IComplaintEventDocument extends Omit<IComplaintEvent, '_id'>, Document {}

const ComplaintEventSchema = new Schema<IComplaintEventDocument>(
  {
    complaintId: {
      type: Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
    },
    toStatus: {
      type: String,
    },
    eventType: {
      type: String,
      enum: ['created', 'assigned', 'status_changed', 'note_added', 'resolved', 'closed', 'reopened'],
      default: 'note_added',
      required: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    actorRole: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    occurredAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: false,
    collection: 'complaintEvents',
  }
);

// Compound indexes matching SRS §9:
// complaintEvents: complaintId, fromStatus, toStatus, actorId, note, occurredAt
ComplaintEventSchema.index({ complaintId: 1, occurredAt: -1 });
ComplaintEventSchema.index({ actorId: 1, occurredAt: -1 });

export const ComplaintEventModel: Model<IComplaintEventDocument> =
  mongoose.models.ComplaintEvent ||
  mongoose.model<IComplaintEventDocument>('ComplaintEvent', ComplaintEventSchema);
