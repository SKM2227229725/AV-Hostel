import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export type AttendanceStatus = 'present' | 'absent' | 'leave' | 'on_leave' | 'late';

export interface IAttendance {
  _id: Types.ObjectId;
  propertyId: Types.ObjectId;
  tenantId: Types.ObjectId;
  date: string; // Formatted as YYYY-MM-DD
  status: AttendanceStatus;
  markedBy: Types.ObjectId;
  remarks?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAttendanceDocument extends Omit<IAttendance, '_id'>, Document {}

const AttendanceSchema = new Schema<IAttendanceDocument>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'leave', 'on_leave', 'late'],
      default: 'present',
      required: true,
      index: true,
    },
    markedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'attendance',
  }
);

AttendanceSchema.index({ propertyId: 1, tenantId: 1, date: 1 }, { unique: true });
AttendanceSchema.index({ propertyId: 1, date: -1 });

export const AttendanceModel: Model<IAttendanceDocument> =
  mongoose.models.Attendance || mongoose.model<IAttendanceDocument>('Attendance', AttendanceSchema);
