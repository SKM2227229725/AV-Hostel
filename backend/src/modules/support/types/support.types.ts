import {
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../../database/models/support/SupportTicket';
import { z } from 'zod';
import {
  createSupportTicketSchema,
  updateSupportTicketSchema,
  querySupportTicketSchema,
} from '../validation/support.validation';

export type CreateSupportTicketDto = z.infer<typeof createSupportTicketSchema>;
export type UpdateSupportTicketDto = z.infer<typeof updateSupportTicketSchema>;
export type SupportTicketQueryDto = z.infer<typeof querySupportTicketSchema>;

export interface SanitizedSupportTicket {
  id: string;
  ticketNumber: string;
  createdBy: string;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  assignedTo?: string;
  scope?: string;
  resolutionNotes?: string;
  internalNotes?: string;
  resolvedAt?: Date;
  resolvedBy?: string;
  creator?: {
    id: string;
    displayName: string;
    email: string;
  };
  assignee?: {
    id: string;
    displayName: string;
    email: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface SupportTicketListResponse {
  tickets: SanitizedSupportTicket[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
