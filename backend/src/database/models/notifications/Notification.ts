import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type NotificationType =
  | 'booking'
  | 'payment'
  | 'invoice'
  | 'complaint'
  | 'maintenance'
  | 'notice'
  | 'visitor'
  | 'attendance'
  | 'move_out'
  | 'support'
  | 'system';

export interface INotification {
  _id: Types.ObjectId;
  recipientUserId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  entityType?: string;
  entityId?: Types.ObjectId;
  readAt?: Date | null;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface INotificationDocument extends Omit<INotification, '_id'>, Document {}

const NotificationSchema = new Schema<INotificationDocument>(
  {
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'booking',
        'payment',
        'invoice',
        'complaint',
        'maintenance',
        'notice',
        'visitor',
        'attendance',
        'move_out',
        'support',
        'system',
      ],
      default: 'system',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    entityType: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    entityId: {
      type: Schema.Types.ObjectId,
    },
    readAt: {
      type: Date,
      default: null,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'notifications',
  }
);

// SRS index requirement: recipientUserId + readAt + createdAt
NotificationSchema.index({ recipientUserId: 1, readAt: 1, createdAt: -1 });
NotificationSchema.index({ recipientUserId: 1, createdAt: -1 });

export const NotificationModel: Model<INotificationDocument> =
  mongoose.models.Notification ||
  mongoose.model<INotificationDocument>('Notification', NotificationSchema);
