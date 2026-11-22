import { Schema, model, Document, Model } from 'mongoose';
import { ScopeType, SUPPORTED_SCOPES } from '../../../authorization/types';

export interface IPermission extends Document {
  key: string;
  module: string;
  resource: string;
  action: string;
  description: string;
  allowedScopes: ScopeType[];
  createdAt: Date;
  updatedAt: Date;
}

const permissionSchema = new Schema<IPermission>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    module: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    resource: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    allowedScopes: {
      type: [String],
      enum: SUPPORTED_SCOPES,
      default: ['platform_all'],
    },
  },
  {
    timestamps: true,
    collection: 'permissions',
  }
);

permissionSchema.index({ module: 1, resource: 1 });

export const PermissionModel: Model<IPermission> = model<IPermission>('Permission', permissionSchema);
