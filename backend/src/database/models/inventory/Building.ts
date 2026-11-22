import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IBuilding extends Document {
  propertyId: Types.ObjectId;
  name: string;
  code?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const buildingSchema = new Schema<IBuilding>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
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
    code: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'buildings',
  }
);

buildingSchema.index({ propertyId: 1, name: 1 });

export const BuildingModel: Model<IBuilding> = model<IBuilding>('Building', buildingSchema);
