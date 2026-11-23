/**
 * AV-Hostel Visit Types
 * Aligned with backend/src/modules/enquiries/types/visit.types.ts and SRS v1.1 Table 10, Table 11, Table 22.
 */

import { SanitizedEnquiryStudent, SanitizedEnquiryProperty } from './enquiry';

export type VisitStatus =
  | 'requested'
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface SanitizedVisit {
  id: string;
  enquiryId?: string;
  studentId: string;
  propertyId: string;
  requestedAt: string | Date;
  scheduledAt?: string | Date;
  status: VisitStatus;
  outcome?: string;
  notes?: string;
  student?: SanitizedEnquiryStudent;
  property?: SanitizedEnquiryProperty;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface VisitPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface VisitListResponse {
  visits: SanitizedVisit[];
  pagination: VisitPaginationInfo;
}

export interface CreateVisitPayload {
  propertyId: string;
  enquiryId?: string;
  requestedAt: string | Date;
  notes?: string;
}

export interface UpdateVisitPayload {
  status?: VisitStatus;
  scheduledAt?: string | Date;
  outcome?: string;
  notes?: string;
}

export interface VisitQueryOptions {
  propertyId?: string;
  status?: VisitStatus;
  page?: number;
  limit?: number;
}
