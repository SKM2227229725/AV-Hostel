import { Schema, model, Document, Model, Types } from 'mongoose';
import { BookingStatus } from './Booking';

/**
 * Authoritative Booking Events Model adhering to SRS Table 26:
 * bookingEvents: bookingId, fromStatus, toStatus, actorId, reason, occurredAt
 */
export interface IBookingEvent extends Document {
  _id: Types.ObjectId;
  bookingId: Types.ObjectId;
  fromStatus: BookingStatus;
  toStatus: BookingStatus;
  actorId: Types.ObjectId;
  reason?: string;
  occurredAt: Date;
}

const bookingEventSchema = new Schema<IBookingEvent>(
  {
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
      required: true,
      enum: [
        'requested',
        'accepted',
        'rejected',
        'confirmed',
        'cancelled',
        'checked_in',
        'completed',
      ],
    },
    toStatus: {
      type: String,
      required: true,
      enum: [
        'requested',
        'accepted',
        'rejected',
        'confirmed',
        'cancelled',
        'checked_in',
        'completed',
      ],
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reason: {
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
    collection: 'bookingEvents',
  }
);

// Index for timeline retrieval in chronological order
bookingEventSchema.index({ bookingId: 1, occurredAt: 1 });

export const BookingEventModel: Model<IBookingEvent> = model<IBookingEvent>(
  'BookingEvent',
  bookingEventSchema
);
