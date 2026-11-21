import { Request, Response, NextFunction } from 'express';
import { ZodType, ZodError } from 'zod';
import { sendError } from '../shared/response';

export interface RequestValidationSchema {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export interface ValidatedRequestData {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      validated?: ValidatedRequestData;
    }
  }
}

/**
 * Reusable request validation middleware using Zod.
 * Validates request body, query, and route params.
 * Formats errors safely without exposing schema internals or stack traces.
 * Attaches parsed & transformed values to req.body, req.query, req.params, and req.validated.
 */
export function validate(schema: RequestValidationSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validatedData: ValidatedRequestData = {};

      // 1. Validate route params
      if (schema.params) {
        const parsedParams = await schema.params.parseAsync(req.params);
        validatedData.params = parsedParams;
        Object.defineProperty(req, 'params', {
          value: parsedParams,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }

      // 2. Validate query params
      if (schema.query) {
        const parsedQuery = await schema.query.parseAsync(req.query);
        validatedData.query = parsedQuery;
        Object.defineProperty(req, 'query', {
          value: parsedQuery,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }

      // 3. Validate request body
      if (schema.body) {
        const parsedBody = await schema.body.parseAsync(req.body);
        validatedData.body = parsedBody;
        req.body = parsedBody;
      }

      req.validated = validatedData;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          field: issue.path.join('.') || 'root',
          message: issue.message,
        }));

        sendError(
          res,
          'VALIDATION_ERROR',
          'Request validation failed. Please check the provided parameters.',
          400,
          details
        );
        return;
      }

      next(error);
    }
  };
}
