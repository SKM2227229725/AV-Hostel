import { Request, Response, NextFunction } from 'express';
import {
  SavedPropertyService,
  PropertyNotFoundError,
  IneligiblePropertyError,
  SavedPropertyNotFoundError,
} from '../services/saved-property.service';
import {
  SavedPropertyParamDto,
  SavedPropertiesQueryDto,
} from '../validation/saved-property.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class SavedPropertyController {
  /**
   * POST /api/v1/saved-properties/:propertyId
   * Save a property to favorites for the authenticated Student (SRS Table 22).
   */
  public static async saveProperty(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as SavedPropertyParamDto;
      const propertyId = Array.isArray(params.propertyId)
        ? params.propertyId[0]
        : params.propertyId;

      const result = await SavedPropertyService.saveProperty(userId, propertyId);

      sendSuccess(
        res,
        {
          message: result.isNew
            ? 'Property saved successfully.'
            : 'Property already saved.',
          savedProperty: result,
        },
        result.isNew ? 201 : 200
      );
    } catch (error) {
      if (error instanceof PropertyNotFoundError) {
        sendError(res, 'PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof IneligiblePropertyError) {
        sendError(res, 'INELIGIBLE_PROPERTY', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * DELETE /api/v1/saved-properties/:propertyId
   * Remove a property from favorites for the authenticated Student (SRS Table 22).
   */
  public static async removeSavedProperty(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as SavedPropertyParamDto;
      const propertyId = Array.isArray(params.propertyId)
        ? params.propertyId[0]
        : params.propertyId;

      const result = await SavedPropertyService.removeSavedProperty(userId, propertyId);
      sendSuccess(res, result, 200);
    } catch (error) {
      if (error instanceof PropertyNotFoundError) {
        sendError(res, 'PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof SavedPropertyNotFoundError) {
        sendError(res, 'SAVED_PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/saved-properties
   * Retrieve paginated saved properties for the authenticated Student (SRS Table 16).
   */
  public static async listSavedProperties(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const query = (req.validated?.query || req.query) as SavedPropertiesQueryDto;
      const result = await SavedPropertyService.getSavedProperties(userId, query);

      sendSuccess(res, result.savedProperties, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/saved-properties/:propertyId
   * Check if a property is saved by the authenticated Student.
   */
  public static async checkIsSaved(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userContext?.internalUserId;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as SavedPropertyParamDto;
      const propertyId = Array.isArray(params.propertyId)
        ? params.propertyId[0]
        : params.propertyId;

      const result = await SavedPropertyService.checkIsSaved(userId, propertyId);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
