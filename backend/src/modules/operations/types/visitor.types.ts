import { VisitorStatus } from '../../../database/models/operations/Visitor';
import { z } from 'zod';
import {
  createVisitorSchema,
  updateVisitorSchema,
  queryVisitorsSchema,
} from '../validation/visitor.validation';

export type CreateVisitorDto = z.infer<typeof createVisitorSchema>;
export type UpdateVisitorDto = z.infer<typeof updateVisitorSchema>;
export type VisitorQueryDto = z.infer<typeof queryVisitorsSchema>;

export interface SanitizedVisitor {
  id: string;
  propertyId: string;
  tenantId: string;
  visitorName: string;
  purpose: string;
  contactNumber?: string;
  inAt: Date;
  outAt?: Date;
  approvedBy?: string;
  status: VisitorStatus;
  notes?: string;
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

export interface VisitorListResponse {
  visitors: SanitizedVisitor[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
