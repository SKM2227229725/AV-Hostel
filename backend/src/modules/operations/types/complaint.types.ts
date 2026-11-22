import {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  IComplaintAttachment,
} from '../../../database/models/operations/Complaint';
import { ComplaintEventType } from '../../../database/models/operations/ComplaintEvent';

export interface SanitizedComplaintEvent {
  id: string;
  complaintId: string;
  fromStatus?: string;
  toStatus?: string;
  eventType: ComplaintEventType;
  actorId: string;
  actorRole: string;
  note?: string;
  occurredAt: Date;
}

export interface SanitizedComplaint {
  id: string;
  complaintNumber: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  propertyId: string;
  tenantId: string;
  roomId?: string;
  bedId?: string;
  assignedTo?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  assignedAt?: Date;
  attachments: IComplaintAttachment[];
  resolutionNotes?: string;
  resolvedAt?: Date;
  resolvedBy?: string;
  closedAt?: Date;
  closedBy?: string;
  reopenedAt?: Date;
  reopenReason?: string;
  createdBy: string;
  property?: {
    id: string;
    name: string;
    slug?: string;
    city?: string;
  };
  tenant?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    roomNumber?: string;
    bedCode?: string;
  };
  events?: SanitizedComplaintEvent[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ComplaintListResponse {
  complaints: SanitizedComplaint[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
