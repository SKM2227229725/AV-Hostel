import { Schema, model, Document, Model, Types } from 'mongoose';
import { GrantEffect } from '../../../authorization/types';

export interface IPermissionGrant extends Document {
  roleAssignmentId: Types.ObjectId;
  permissionKey: string;
  effect: GrantEffect;
  propertyId?: string;
  cityId?: string;
  grantedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const permissionGrantSchema = new Schema<IPermissionGrant>(
  {
    roleAssignmentId: {
      type: Schema.Types.ObjectId,
      ref: 'UserRoleAssignment',
      required: true,
      index: true,
    },
    permissionKey: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    effect: {
      type: String,
      required: true,
      enum: ['allow', 'deny'],
      default: 'allow',
    },
    propertyId: {
      type: String,
      trim: true,
    },
    cityId: {
      type: String,
      trim: true,
    },
    grantedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    collection: 'permissionGrants',
  }
);

// Compound unique index ensuring no duplicate grants for the exact same scope target
permissionGrantSchema.index(
  { roleAssignmentId: 1, permissionKey: 1, propertyId: 1, cityId: 1 },
  { unique: true }
);

export const PermissionGrantModel: Model<IPermissionGrant> = model<IPermissionGrant>(
  'PermissionGrant',
  permissionGrantSchema
);
