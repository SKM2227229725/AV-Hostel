import { Schema, model, Document, Model } from 'mongoose';
import { RoleKey, ROLE_KEYS } from '../../../authorization/types';

export interface IRole extends Document {
  key: RoleKey;
  name: string;
  description: string;
  isSystemRole: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: Object.values(ROLE_KEYS),
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    isSystemRole: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'roles',
  }
);

export const RoleModel: Model<IRole> = model<IRole>('Role', roleSchema);
