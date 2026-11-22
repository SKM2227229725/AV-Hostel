import { Router, Request, Response } from 'express';
import { meRouter } from '../modules/users/routes/me.routes';
import { adminRouter } from '../modules/admin/routes/admin.routes';
import { requireAuth } from '../middleware/auth';
import { sendSuccess } from '../shared/response';

/**
 * Central API Router for AV-Hostel backend.
 * Composes feature modules under the /api/v1 prefix.
 */
export const apiRouter = Router();

// Current user, workspace & profile feature routes (SRS §6.1, §7.2)
apiRouter.use('/me', meRouter);

// Super Admin user & platform manager administration routes (SRS §6.2, §7.3)
apiRouter.use('/admin', adminRouter);

// Authentication verification endpoint (Task 0.8)
apiRouter.get('/auth/protected', requireAuth, (req: Request, res: Response) => {
  const authUser = req.auth!;

  sendSuccess(res, {
    message: 'Access granted to protected endpoint',
    userId: authUser.userId,
    sessionId: authUser.sessionId,
    authenticatedAt: new Date().toISOString(),
  });
});
