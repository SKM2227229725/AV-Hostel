import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SupportController } from '../controllers/support.controller';
import {
  createSupportTicketSchema,
  updateSupportTicketSchema,
  querySupportTicketSchema,
  supportTicketIdParamSchema,
} from '../validation/support.validation';

export const supportRouter = Router();

supportRouter.use(requireAuth);
supportRouter.use(loadUserContextMiddleware);

// Create Support Ticket: Authenticated user (SRS Table 14)
supportRouter.post(
  '/',
  validate({ body: createSupportTicketSchema }),
  SupportController.createTicket
);

// List Support Tickets: Scoped to caller (SRS Table 14)
supportRouter.get(
  '/',
  validate({ query: querySupportTicketSchema }),
  SupportController.listTickets
);

// Get Support Ticket Detail: Scoped (SRS Table 14)
supportRouter.get(
  '/:id',
  validate({ params: supportTicketIdParamSchema }),
  SupportController.getTicketById
);

// Update Support Ticket: Staff manage or Resident cancel (SRS Table 14)
supportRouter.patch(
  '/:id',
  validate({ params: supportTicketIdParamSchema, body: updateSupportTicketSchema }),
  SupportController.updateTicket
);
