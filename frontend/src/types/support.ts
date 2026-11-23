/**
 * AV-Hostel Support Ticket Types
 * Aligned with backend/src/modules/support/types/support.types.ts and SRS §13.1, Table 8, Table 14.
 */

export type SupportTicketCategory =
  | 'booking'
  | 'payment'
  | 'onboarding'
  | 'verification'
  | 'technical'
  | 'general';

export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed' | 'cancelled';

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
  resolvedAt?: string | Date;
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
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface SupportTicketPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateSupportTicketPayload {
  subject: string;
  description: string;
  category?: SupportTicketCategory;
  priority?: SupportTicketPriority;
  scope?: string;
}

export interface UpdateSupportTicketPayload {
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  assignedTo?: string;
  resolutionNotes?: string;
  internalNotes?: string;
}

export interface SupportTicketQueryOptions {
  status?: SupportTicketStatus;
  category?: SupportTicketCategory;
  priority?: SupportTicketPriority;
  scope?: string;
  assignedTo?: string;
  page?: number;
  limit?: number;
}

export interface SupportTicketListResponse {
  tickets: SanitizedSupportTicket[];
  pagination: SupportTicketPaginationInfo;
}
