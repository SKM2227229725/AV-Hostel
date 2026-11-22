import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const bookingIdParamSchema = z
  .object({
    id: z
      .string({ required_error: 'Booking ID is required.' })
      .regex(OBJECT_ID_REGEX, { message: 'Invalid Booking ID format. Must be a 24-character hexadecimal ObjectId.' }),
  })
  .strict();

export type BookingIdParamDto = z.infer<typeof bookingIdParamSchema>;

export const createBookingSchema = z
  .object({
    propertyId: z
      .string({ required_error: 'Property ID is required.' })
      .regex(OBJECT_ID_REGEX, { message: 'Invalid Property ID format. Must be a 24-character hexadecimal ObjectId.' }),
    bedId: z
      .string({ required_error: 'Bed ID is required.' })
      .regex(OBJECT_ID_REGEX, { message: 'Invalid Bed ID format. Must be a 24-character hexadecimal ObjectId.' }),
    requestedStart: z
      .string({ required_error: 'Requested start date is required.' })
      .datetime({ message: 'Requested start date must be a valid ISO 8601 date string.' }),
    requestedEnd: z
      .string({ required_error: 'Requested end date is required.' })
      .datetime({ message: 'Requested end date must be a valid ISO 8601 date string.' }),
    idempotencyKey: z
      .string()
      .trim()
      .min(1, 'idempotencyKey cannot be empty.')
      .max(100, 'idempotencyKey cannot exceed 100 characters.')
      .optional(),
    enquiryId: z
      .string()
      .regex(OBJECT_ID_REGEX, { message: 'Invalid Enquiry ID format.' })
      .optional(),
    visitId: z
      .string()
      .regex(OBJECT_ID_REGEX, { message: 'Invalid Visit ID format.' })
      .optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters.')
      .optional(),
  })
  .strict()
  .refine(
    (data) => {
      const start = new Date(data.requestedStart).getTime();
      const end = new Date(data.requestedEnd).getTime();
      return end > start;
    },
    {
      message: 'requestedEnd must be strictly after requestedStart.',
      path: ['requestedEnd'],
    }
  );

export type CreateBookingDto = z.infer<typeof createBookingSchema>;

export const bookingDecisionSchema = z
  .object({
    decision: z.enum(['accept', 'reject'], {
      required_error: 'Decision is required (must be either "accept" or "reject").',
    }),
    reason: z
      .string()
      .trim()
      .max(1000, 'Reason cannot exceed 1000 characters.')
      .optional(),
  })
  .strict();

export type BookingDecisionDto = z.infer<typeof bookingDecisionSchema>;

export const bookingCancelSchema = z
  .object({
    reason: z
      .string({ required_error: 'Cancellation reason is required.' })
      .trim()
      .min(3, 'Cancellation reason must be at least 3 characters.')
      .max(1000, 'Cancellation reason cannot exceed 1000 characters.'),
  })
  .strict();

export type BookingCancelDto = z.infer<typeof bookingCancelSchema>;

export const bookingConfirmSchema = z
  .object({
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters.')
      .optional(),
  })
  .strict();

export type BookingConfirmDto = z.infer<typeof bookingConfirmSchema>;

export const bookingQuerySchema = z
  .object({
    propertyId: z.string().regex(OBJECT_ID_REGEX).optional(),
    bedId: z.string().regex(OBJECT_ID_REGEX).optional(),
    status: z
      .enum([
        'requested',
        'accepted',
        'rejected',
        'confirmed',
        'cancelled',
        'checked_in',
        'completed',
      ])
      .optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  })
  .strict();

export type BookingQueryDto = z.infer<typeof bookingQuerySchema>;
