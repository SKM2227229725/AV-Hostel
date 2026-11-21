import { Response } from 'express';
import { ApiResponse } from './types';

/**
 * Send a standardized API success response (SRS §7.1 & §7.8)
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>
): void {
  const requestId = (res.locals.requestId as string) || res.req?.id || 'unknown';
  const payload: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      requestId,
      ...(meta || {}),
    },
  };
  res.status(statusCode).json(payload);
}

/**
 * Send a standardized API error response (SRS §7.1 & §7.8)
 */
export function sendError(
  res: Response,
  code: string,
  message: string,
  statusCode = 400,
  details?: unknown,
  meta?: Record<string, unknown>
): void {
  const requestId = (res.locals.requestId as string) || res.req?.id || 'unknown';
  const payload: ApiResponse<never> = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
    meta: {
      requestId,
      ...(meta || {}),
    },
  };
  res.status(statusCode).json(payload);
}
