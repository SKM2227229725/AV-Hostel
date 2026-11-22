import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IFloor extends Document {
  propertyId: Types.ObjectId;
  buildingId: Types.ObjectId;
  name: string;
  level: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const floorSchema = new Schema<IFloor>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    buildingId: {
      type: Schema.Types.ObjectId,
      ref: 'Building',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    level: {
      type: Number,
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'floors',
  }
);

floorSchema.index({ buildingId: 1, level: 1 });
floorSchema.index({ propertyId: 1, buildingId: 1 });

export const FloorModel: Model<IFloor> = model<IFloor>('Floor', floorSchema);
