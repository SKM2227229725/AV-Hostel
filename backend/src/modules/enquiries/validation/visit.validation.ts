import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const visitIdParamSchema = z
  .object({
    id: z
      .string({ required_error: 'Visit ID parameter is required' })
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid visit ID format: must be a 24-character hexadecimal ObjectId'),
  })
  .strict();

export type VisitIdParamDto = z.infer<typeof visitIdParamSchema>;

export const createVisitSchema = z
  .object({
    propertyId: z
      .string({ required_error: 'propertyId is required' })
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid propertyId: must be a 24-character hexadecimal ObjectId'),
    enquiryId: z
      .string()
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid enquiryId: must be a 24-character hexadecimal ObjectId')
      .optional(),
    requestedAt: z.coerce.date({ required_error: 'requestedAt is required' }),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional(),
  })
  .strict({ message: 'Request contains unrecognized or forbidden fields' });

export type CreateVisitDto = z.infer<typeof createVisitSchema>;

export const updateVisitSchema = z
  .object({
    status: z
      .enum(['requested', 'scheduled', 'completed', 'cancelled', 'no_show'], {
        errorMap: () => ({ message: 'Invalid visit status' }),
      })
      .optional(),
    scheduledAt: z.coerce.date().optional(),
    outcome: z
      .string()
      .trim()
      .max(500, 'Outcome cannot exceed 500 characters')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional(),
  })
  .strict({ message: 'Request contains unrecognized or forbidden fields' });

export type UpdateVisitDto = z.infer<typeof updateVisitSchema>;

export const visitQuerySchema = z
  .object({
    propertyId: z
      .string()
      .trim()
      .regex(OBJECT_ID_REGEX, 'propertyId filter must be a 24-character hexadecimal ObjectId')
      .optional(),
    status: z
      .enum(['requested', 'scheduled', 'completed', 'cancelled', 'no_show'])
      .optional(),
    page: z.coerce
      .number({ invalid_type_error: 'Page must be a number' })
      .int()
      .min(1)
      .optional()
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: 'Limit must be a number' })
      .int()
      .min(1)
      .max(100)
      .optional()
      .default(20),
  })
  .strict({ message: 'Request contains unrecognized query parameters' });

export type VisitQueryDto = z.infer<typeof visitQuerySchema>;
