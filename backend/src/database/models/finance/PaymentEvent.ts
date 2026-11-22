import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type PaymentEventType = 'submitted' | 'verified' | 'rejected' | 'reversed' | 'note_added';

export interface IPaymentEvent {
  _id: Types.ObjectId;
  manualPaymentId: Types.ObjectId;
  eventType: PaymentEventType;
  actorId: Types.ObjectId;
  actorRole: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string;
  occurredAt: Date;
}

export interface IPaymentEventDocument extends Omit<IPaymentEvent, '_id'>, Document {}

const PaymentEventSchema = new Schema<IPaymentEventDocument>(
  {
    manualPaymentId: {
      type: Schema.Types.ObjectId,
      ref: 'ManualPayment',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: ['submitted', 'verified', 'rejected', 'reversed', 'note_added'],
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
    fromStatus: {
      type: String,
    },
    toStatus: {
      type: String,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    occurredAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: false,
    collection: 'paymentEvents',
  }
);

// Indexes matching SRS §9
// paymentEvents: manualPaymentId, eventType, actorId, note, occurredAt; append-only history
PaymentEventSchema.index({ manualPaymentId: 1, occurredAt: -1 });
PaymentEventSchema.index({ actorId: 1, occurredAt: -1 });

export const PaymentEventModel: Model<IPaymentEventDocument> =
  mongoose.models.PaymentEvent || mongoose.model<IPaymentEventDocument>('PaymentEvent', PaymentEventSchema);
