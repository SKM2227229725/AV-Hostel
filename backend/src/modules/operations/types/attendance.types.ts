import { AttendanceStatus } from '../../../database/models/operations/Attendance';
import { z } from 'zod';
import {
  markAttendanceSchema,
  bulkMarkAttendanceSchema,
  queryAttendanceSchema,
} from '../validation/attendance.validation';

export type MarkAttendanceDto = z.infer<typeof markAttendanceSchema>;
export type BulkMarkAttendanceDto = z.infer<typeof bulkMarkAttendanceSchema>;
export type AttendanceQueryDto = z.infer<typeof queryAttendanceSchema>;

export interface SanitizedAttendance {
  id: string;
  propertyId: string;
  tenantId: string;
  date: string;
  status: AttendanceStatus;
  markedBy: string;
  remarks?: string;
  property?: {
    id: string;
    name: string;
    city?: string;
  };
  tenant?: {
    id: string;
    fullName: string;
    phone?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface AttendanceListResponse {
  records: SanitizedAttendance[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface BulkAttendanceResponse {
  date: string;
  count: number;
  records: SanitizedAttendance[];
}
