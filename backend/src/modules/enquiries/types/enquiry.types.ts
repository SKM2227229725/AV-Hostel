import { EnquiryStatus } from '../../../database/models/enquiries/Enquiry';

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
  preferredMoveInDate?: Date;
  message: string;
  status: EnquiryStatus;
  assignedTo?: string;
  response?: string;
  student?: SanitizedEnquiryStudent;
  property?: SanitizedEnquiryProperty;
  createdAt: Date;
  updatedAt: Date;
}

export interface EnquiryPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
