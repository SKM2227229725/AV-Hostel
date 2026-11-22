import {
  MaintenancePriority,
  MaintenanceStatus,
} from '../../../database/models/operations/MaintenanceTask';

export interface SanitizedMaintenanceTask {
  id: string;
  propertyId: string;
  complaintId?: string;
  roomId?: string;
  bedId?: string;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  assigneeId?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  assigneeName?: string;
  costMinor?: number;
  proofAssetId?: string;
  proofUrl?: string;
  scheduledDate?: Date;
  completedAt?: Date;
  completedBy?: string;
  cancelledAt?: Date;
  cancelledBy?: string;
  cancellationReason?: string;
  notes?: string;
  createdBy: string;
  property?: {
    id: string;
    name: string;
    slug?: string;
    city?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface MaintenanceTaskListResponse {
  tasks: SanitizedMaintenanceTask[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
