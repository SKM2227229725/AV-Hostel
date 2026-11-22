import { Schema, model, Document, Model, Types } from 'mongoose';

export type EnquiryStatus =
  | 'new'
  | 'contacted'
  | 'visit_scheduled'
  | 'visited'
  | 'converted'
  | 'closed';

export interface IEnquiry extends Document {
  studentId: Types.ObjectId; // User._id of student
  propertyId: Types.ObjectId; // Property._id
  preferredMoveInDate?: Date;
  message: string;
  status: EnquiryStatus;
  assignedTo?: Types.ObjectId; // User._id of staff/warden
  response?: string; // Owner/staff response or notes
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const enquirySchema = new Schema<IEnquiry>(
  {
    studentId: {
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
    preferredMoveInDate: {
      type: Date,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 2000,
    },
    status: {
      type: String,
      required: true,
      enum: ['new', 'contacted', 'visit_scheduled', 'visited', 'converted', 'closed'],
      default: 'new',
      index: true,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    response: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'enquiries',
  }
);

enquirySchema.index({ studentId: 1, createdAt: -1 });
enquirySchema.index({ propertyId: 1, status: 1, createdAt: -1 });
enquirySchema.index({ propertyId: 1, studentId: 1 });

export const EnquiryModel: Model<IEnquiry> = model<IEnquiry>('Enquiry', enquirySchema);
