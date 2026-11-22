import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IRoom extends Document {
  propertyId: Types.ObjectId;
  buildingId: Types.ObjectId;
  floorId: Types.ObjectId;
  roomNumber: string;
  sharingType: string;
  capacity: number;
  amenities: string[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roomSchema = new Schema<IRoom>(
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
    floorId: {
      type: Schema.Types.ObjectId,
      ref: 'Floor',
      required: true,
      index: true,
    },
    roomNumber: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 50,
    },
    sharingType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
      default: 'single',
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
    },
    amenities: {
      type: [String],
      default: [],
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'rooms',
  }
);

roomSchema.index({ floorId: 1, roomNumber: 1 });
roomSchema.index({ propertyId: 1, buildingId: 1, floorId: 1 });

export const RoomModel: Model<IRoom> = model<IRoom>('Room', roomSchema);
