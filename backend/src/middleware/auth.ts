import { Request, Response, NextFunction } from 'express';
import { getAuth } from '@clerk/express';
import { config } from '../config';
import { sendError } from '../shared/response';

export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  claims: Record<string, unknown>;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedUser;
    }
  }
}

/**
 * Enforce Clerk authentication on protected routes.
 * Rejects missing, malformed, invalid, or expired tokens.
 * Attaches verified identity to req.auth in a type-safe manner.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // If verified identity is already attached to request, proceed
  if (req.auth && req.auth.userId) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;

  // 1. Missing Authorization header
  if (!authHeader) {
    sendError(res, 'UNAUTHORIZED', 'Authentication required. Authorization header is missing.', 401);
    return;
  }

  // 2. Malformed Authorization header
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    sendError(
      res,
      'MALFORMED_AUTHORIZATION_HEADER',
      'Invalid authorization format. Expected format: Bearer <token>',
      401
    );
    return;
  }

  // 3. Verify server has active Clerk secret configured
  if (!config.clerkSecretKey) {
    sendError(
      res,
      'UNAUTHORIZED',
      'Authentication service is not configured on this server (missing CLERK_SECRET_KEY).',
      401
    );
    return;
  }

  // 4. Extract Clerk auth state verified by clerkMiddleware
  try {
    const authState = getAuth(req);

    if (!authState || !authState.userId) {
      sendError(res, 'UNAUTHORIZED', 'Invalid or expired session token.', 401);
      return;
    }

    // Attach verified identity information
    req.auth = {
      userId: authState.userId,
      sessionId: authState.sessionId || '',
      claims: (authState.sessionClaims as unknown as Record<string, unknown>) || {},
    };

    next();
  } catch (error) {
    const requestId = req.id || (res.locals.requestId as string) || 'unknown';
    console.error(
      `[AUTH_ERROR] [${requestId}] Token verification error:`,
      error instanceof Error ? error.message : 'Unknown error'
    );
    sendError(res, 'UNAUTHORIZED', 'Authentication verification failed.', 401);
  }
}
