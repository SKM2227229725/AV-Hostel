import { Request, Response, NextFunction } from 'express';
import {
  OwnerProfileService,
  OwnerProfileNotFoundError,
  OwnerProfileAlreadyExistsError,
  UnauthorizedOwnerRoleError,
} from '../services/owner-profile.service';
import { sendSuccess, sendError } from '../../../shared/response';
import { CreateOwnerProfileDto, UpdateOwnerProfileDto } from '../validation/owner.validation';

export class OwnerProfileController {
  /**
   * GET /api/v1/owner/profile
   * Retrieve current Owner's profile and onboarding state.
   */
  public static async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const profile = await OwnerProfileService.getProfile(userId);
      sendSuccess(res, profile);
    } catch (error) {
      if (error instanceof OwnerProfileNotFoundError) {
        sendError(res, 'OWNER_PROFILE_NOT_FOUND', error.message, 404);
        return;
      }
      next(error);
    }
  }

  /**
   * POST /api/v1/owner/profile
   * Initialize Owner profile for authenticated user.
   */
  public static async initializeProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext || !userContext.internalUserId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const dto = (req.validated?.body || req.body) as CreateOwnerProfileDto;
      const profile = await OwnerProfileService.initializeProfile(
        userContext.internalUserId,
        dto,
        userContext
      );

      sendSuccess(
        res,
        {
          message: 'Owner profile initialized successfully.',
          profile,
        },
        201
      );
    } catch (error) {
      if (error instanceof OwnerProfileAlreadyExistsError) {
        sendError(res, 'OWNER_PROFILE_EXISTS', error.message, 409);
        return;
      }

      if (error instanceof UnauthorizedOwnerRoleError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/owner/profile
   * Update permitted fields of the authenticated Owner's profile.
   */
  public static async updateProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const dto = (req.validated?.body || req.body) as UpdateOwnerProfileDto;
      const profile = await OwnerProfileService.updateProfile(userId, dto);

      sendSuccess(res, {
        message: 'Owner profile updated successfully.',
        profile,
      });
    } catch (error) {
      if (error instanceof OwnerProfileNotFoundError) {
        sendError(res, 'OWNER_PROFILE_NOT_FOUND', error.message, 404);
        return;
      }
      next(error);
    }
  }

  /**
   * GET /api/v1/owner/onboarding/status
   * Retrieve the current onboarding state of the authenticated Owner.
   */
  public static async getOnboardingStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const status = await OwnerProfileService.getOnboardingStatus(userId);
      sendSuccess(res, status);
    } catch (error) {
      next(error);
    }
  }
}
