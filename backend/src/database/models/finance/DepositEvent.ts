import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type DepositEventType = 'created' | 'deduction_added' | 'settled' | 'refunded' | 'forfeited';

export interface IDepositEvent {
  _id: Types.ObjectId;
  depositId: Types.ObjectId;
  eventType: DepositEventType;
  actorId: Types.ObjectId;
  actorRole: string;
  fromStatus?: string;
  toStatus?: string;
  amountMinor?: number;
  note?: string;
  occurredAt: Date;
}

export interface IDepositEventDocument extends Omit<IDepositEvent, '_id'>, Document {}

const DepositEventSchema = new Schema<IDepositEventDocument>(
  {
    depositId: {
      type: Schema.Types.ObjectId,
      ref: 'Deposit',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: ['created', 'deduction_added', 'settled', 'refunded', 'forfeited'],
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
    amountMinor: {
      type: Number,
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
    collection: 'depositEvents',
  }
);

// Indexes matching SRS lines 624-625: Deposit, DepositEvent
DepositEventSchema.index({ depositId: 1, occurredAt: -1 });

export const DepositEventModel: Model<IDepositEventDocument> =
  mongoose.models.DepositEvent || mongoose.model<IDepositEventDocument>('DepositEvent', DepositEventSchema);
