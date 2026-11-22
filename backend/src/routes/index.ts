import { Router, Request, Response } from 'express';
import { meRouter } from '../modules/users/routes/me.routes';
import { adminRouter } from '../modules/admin/routes/admin.routes';
import { ownerRouter } from '../modules/owners/routes/owner.routes';
import { propertyRouter } from '../modules/properties/routes/property.routes';
import { operationsRouter } from '../modules/operations/routes/operations.routes';
import { marketplaceRouter } from '../modules/marketplace/routes/marketplace.routes';
import { savedPropertyRouter } from '../modules/marketplace/routes/saved-property.routes';
import { enquiryRouter } from '../modules/enquiries/routes/enquiry.routes';
import { visitRouter } from '../modules/enquiries/routes/visit.routes';
import { bookingRouter } from '../modules/bookings/routes/booking.routes';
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

// Operations routes: verification review and decisions (SRS §4.3, §7.3)
apiRouter.use('/operations', operationsRouter);

// Hostel Owner profile & onboarding routes (SRS §4.4, §7.4)
apiRouter.use('/owner', ownerRouter);

// Property management routes (SRS §4.4, §7.4)
apiRouter.use('/properties', propertyRouter);

// Public marketplace discovery and property details routes (SRS §6.5, §7.5)
apiRouter.use('/marketplace', marketplaceRouter);

// Student Saved Properties (Favorites) routes (SRS Table 16, Table 22)
apiRouter.use('/saved-properties', savedPropertyRouter);
apiRouter.use('/marketplace/saved-properties', savedPropertyRouter);

// Enquiries and Visit Requests routes (SRS Table 10, Table 11, Table 22)
apiRouter.use('/enquiries', enquiryRouter);
apiRouter.use('/visits', visitRouter);

// Bookings routes (SRS Table 10, Table 11, Table 22, Table 26)
apiRouter.use('/bookings', bookingRouter);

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
