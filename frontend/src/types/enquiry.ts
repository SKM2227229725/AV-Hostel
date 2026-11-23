/**
 * AV-Hostel Enquiry Types
 * Aligned with backend/src/modules/enquiries/types/enquiry.types.ts and SRS v1.1 Table 10, Table 11, Table 22.
 */

export type EnquiryStatus =
  | 'new'
  | 'contacted'
  | 'visit_scheduled'
  | 'visited'
  | 'converted'
  | 'closed';

export interface SanitizedEnquiryStudent {
  id: string;
  displayName: string;
  email?: string;
  phone?: string;
}

export interface SanitizedEnquiryProperty {
  id: string;
  name: string;
  slug: string;
  city: string;
  locality: string;
}

export interface SanitizedEnquiry {
  id: string;
  studentId: string;
  propertyId: string;
  preferredMoveInDate?: string | Date;
  message: string;
  status: EnquiryStatus;
  assignedTo?: string;
  response?: string;
  student?: SanitizedEnquiryStudent;
  property?: SanitizedEnquiryProperty;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface EnquiryPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EnquiryListResponse {
  enquiries: SanitizedEnquiry[];
  pagination: EnquiryPaginationInfo;
}

export interface CreateEnquiryPayload {
  propertyId: string;
  message: string;
  preferredMoveInDate?: string | Date;
}

export interface UpdateEnquiryPayload {
  status?: EnquiryStatus;
  response?: string;
  assignedTo?: string;
}

export interface EnquiryQueryOptions {
  propertyId?: string;
  status?: EnquiryStatus;
  page?: number;
  limit?: number;
}
