/**
 * AV-Hostel Daily Roll Call & Attendance Types
 * Aligned with backend/src/modules/operations/types/attendance.types.ts and SRS §6.6, §7.6.
 */

export type AttendanceStatus = 'present' | 'absent' | 'leave' | 'on_leave' | 'late';

export interface SanitizedAttendance {
  id: string;
  propertyId: string;
  tenantId: string;
  date: string; // YYYY-MM-DD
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
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface MarkAttendancePayload {
  propertyId: string;
  tenantId: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent' | 'on_leave';
  remarks?: string;
}

export interface BulkMarkAttendanceRecord {
  tenantId: string;
  status: 'present' | 'absent' | 'on_leave';
  remarks?: string;
}

export interface BulkMarkAttendancePayload {
  propertyId: string;
  date: string; // YYYY-MM-DD
  records: BulkMarkAttendanceRecord[];
}

export interface AttendanceQueryOptions {
  propertyId?: string;
  tenantId?: string;
  date?: string; // YYYY-MM-DD
  startDate?: string;
  endDate?: string;
  status?: 'present' | 'absent' | 'on_leave';
  page?: number;
  limit?: number;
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
