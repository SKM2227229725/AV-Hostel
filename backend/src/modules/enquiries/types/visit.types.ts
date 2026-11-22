import { VisitStatus } from '../../../database/models/enquiries/Visit';
import { SanitizedEnquiryStudent, SanitizedEnquiryProperty } from './enquiry.types';

export interface SanitizedVisit {
  id: string;
  enquiryId?: string;
  studentId: string;
  propertyId: string;
  requestedAt: Date;
  scheduledAt?: Date;
  status: VisitStatus;
  outcome?: string;
  notes?: string;
  student?: SanitizedEnquiryStudent;
  property?: SanitizedEnquiryProperty;
  createdAt: Date;
  updatedAt: Date;
}

export interface VisitPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
