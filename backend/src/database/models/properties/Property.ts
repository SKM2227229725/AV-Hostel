import { Schema, model, Document, Model, Types } from 'mongoose';

export type PropertyType = 'hostel' | 'pg' | 'apartment' | 'co_living';
export type GenderCategory = 'boys' | 'girls' | 'coed';
export type PropertyStatus = 'draft' | 'active' | 'inactive' | 'archived';
export type PropertyVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface IGeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface IProperty extends Document {
  ownerId: Types.ObjectId;
  name: string;
  slug: string;
  address: string;
  locality: string;
  city: string;
  geo?: IGeoPoint;
  propertyType: PropertyType;
  genderCategory: GenderCategory;
  description?: string;
  rules: string[];
  amenities: string[];
  status: PropertyStatus;
  verificationStatus: PropertyVerificationStatus;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const geoSchema = new Schema<IGeoPoint>(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (val: number[]) => Array.isArray(val) && val.length === 2,
        message: 'Coordinates must be an array of two numbers [longitude, latitude]',
      },
    },
  },
  { _id: false }
);

const propertySchema = new Schema<IProperty>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    locality: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },
    geo: {
      type: geoSchema,
      required: false,
    },
    propertyType: {
      type: String,
      required: true,
      enum: ['hostel', 'pg', 'apartment', 'co_living'],
      default: 'hostel',
    },
    genderCategory: {
      type: String,
      required: true,
      enum: ['boys', 'girls', 'coed'],
      default: 'coed',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    rules: {
      type: [String],
      default: [],
    },
    amenities: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'active', 'inactive', 'archived'],
      default: 'draft',
      index: true,
    },
    verificationStatus: {
      type: String,
      required: true,
      enum: ['unverified', 'pending', 'verified', 'rejected'],
      default: 'unverified',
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
    collection: 'properties',
  }
);

// Compound indexes according to SRS §9.2
propertySchema.index({ city: 1, locality: 1 });
propertySchema.index({ ownerId: 1, status: 1 });
propertySchema.index({ city: 1, status: 1, verificationStatus: 1 });

export const PropertyModel: Model<IProperty> = model<IProperty>(
  'Property',
  propertySchema
);
