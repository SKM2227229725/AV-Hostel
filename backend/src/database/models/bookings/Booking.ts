import { Schema, model, Document, Model, Types } from 'mongoose';

/**
 * Authoritative Booking Statuses adhering strictly to SRS Table 10:
 * requested → accepted / rejected; accepted → confirmed → checked_in → completed;
 * cancellation path records actor/reason.
 */
export type BookingStatus =
  | 'requested'
  | 'accepted'
  | 'rejected'
  | 'confirmed'
  | 'cancelled'
  | 'checked_in'
  | 'completed';

export interface IBooking extends Document {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  ownerId: Types.ObjectId;
  propertyId: Types.ObjectId;
  bedId: Types.ObjectId;
  requestedStart: Date;
  requestedEnd: Date;
  status: BookingStatus;
  decisionBy?: Types.ObjectId;
  decidedAt?: Date;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: Types.ObjectId;
  cancelledAt?: Date;
  idempotencyKey?: string;
  enquiryId?: Types.ObjectId;
  visitId?: Types.ObjectId;
  notes?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    bedId: {
      type: Schema.Types.ObjectId,
      ref: 'Bed',
      required: true,
      index: true,
    },
    requestedStart: {
      type: Date,
      required: true,
    },
    requestedEnd: {
      type: Date,
      required: true,
    },
    status: {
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
      default: 'requested',
      index: true,
    },
    decisionBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    decidedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    cancelledAt: {
      type: Date,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    enquiryId: {
      type: Schema.Types.ObjectId,
      ref: 'Enquiry',
    },
    visitId: {
      type: Schema.Types.ObjectId,
      ref: 'Visit',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'bookings',
  }
);

// Compound indexes strictly per SRS §9.2 and Table 26
// 1. Idempotency protection: unique per actor where used (SRS §9.2)
bookingSchema.index(
  { studentId: 1, idempotencyKey: 1 },
  { unique: true, sparse: true }
);

// 2. Concurrency & availability checking: active bed reservations/allocations (SRS §8.5, §9.2)
bookingSchema.index({ bedId: 1, status: 1, requestedStart: 1, requestedEnd: 1 });

// 3. Student booking history
bookingSchema.index({ studentId: 1, createdAt: -1 });

// 4. Property-level booking management queue
bookingSchema.index({ propertyId: 1, status: 1, createdAt: -1 });

// 5. Owner-level booking management queue
bookingSchema.index({ ownerId: 1, status: 1, createdAt: -1 });

export const BookingModel: Model<IBooking> = model<IBooking>('Booking', bookingSchema);
