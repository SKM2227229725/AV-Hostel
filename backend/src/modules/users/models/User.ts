import { Schema, model, Document, Model } from 'mongoose';

export type UserStatus = 'active' | 'suspended' | 'pending';

export interface IUser extends Document {
  clerkUserId: string;
  email: string;
  phone?: string;
  displayName: string;
  avatarAssetId?: string;
  status: UserStatus;
  lastSeenAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    clerkUserId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    avatarAssetId: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'pending'],
      default: 'active',
      index: true,
    },
    lastSeenAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

export const UserModel: Model<IUser> = model<IUser>('User', userSchema);
