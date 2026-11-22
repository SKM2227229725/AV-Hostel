import { Schema, model, Document, Model, Types } from 'mongoose';

export interface ISavedProperty extends Document {
  userId: Types.ObjectId; // internal AV-Hostel User ID (User._id)
  propertyId: Types.ObjectId; // reference to Property (Property._id)
  createdAt: Date;
  updatedAt: Date;
}

const savedPropertySchema = new Schema<ISavedProperty>(
  {
    userId: {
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
  },
  {
    timestamps: true,
    collection: 'savedProperties',
  }
);

// Compound unique index ensuring a user cannot save the same property more than once (SRS §9.2)
savedPropertySchema.index({ userId: 1, propertyId: 1 }, { unique: true });

// Compound index for sorted pagination retrieval
savedPropertySchema.index({ userId: 1, createdAt: -1 });

export const SavedPropertyModel: Model<ISavedProperty> = model<ISavedProperty>(
  'SavedProperty',
  savedPropertySchema
);
