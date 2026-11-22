import { Request, Response, NextFunction } from 'express';
import {
  PropertyService,
  PropertyNotFoundError,
  UnauthorizedPropertyAccessError,
} from '../services/property.service';
import { sendSuccess, sendError } from '../../../shared/response';
import {
  CreatePropertyDto,
  UpdatePropertyDto,
  PropertyQueryDto,
} from '../validation/property.validation';

export class PropertyController {
  /**
   * POST /api/v1/properties
   * Create a new property draft under the authenticated Owner (SRS §4.4, §7.4).
   */
  public static async createProperty(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const ownerUserId = req.userContext?.internalUserId;
      if (!ownerUserId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const dto = (req.validated?.body || req.body) as CreatePropertyDto;
      const property = await PropertyService.createProperty(ownerUserId, dto);

      sendSuccess(
        res,
        {
          message: 'Property draft created successfully.',
          property,
        },
        201
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/properties
   * List properties visible within the caller's authorized scope (SRS §5.3, §7.4).
   */
  public static async listProperties(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const query = (req.validated?.query || req.query) as PropertyQueryDto;
      const result = await PropertyService.listProperties(userContext, query);

      sendSuccess(res, result.properties, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/properties/:propertyId
   * Retrieve property details with ownership and scope enforcement (SRS §5.3, §7.4).
   */
  public static async getProperty(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const propertyId = Array.isArray(req.params.propertyId)
        ? req.params.propertyId[0]
        : req.params.propertyId;

      const property = await PropertyService.getPropertyById(propertyId, userContext);
      sendSuccess(res, property);
    } catch (error) {
      if (error instanceof PropertyNotFoundError) {
        sendError(res, 'PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof UnauthorizedPropertyAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/properties/:propertyId
   * Update editable fields of a property draft (SRS §4.4, §7.4).
   */
  public static async updateProperty(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const propertyId = Array.isArray(req.params.propertyId)
        ? req.params.propertyId[0]
        : req.params.propertyId;

      const dto = (req.validated?.body || req.body) as UpdatePropertyDto;
      const updated = await PropertyService.updateProperty(propertyId, dto, userContext);

      sendSuccess(res, {
        message: 'Property updated successfully.',
        property: updated,
      });
    } catch (error) {
      if (error instanceof PropertyNotFoundError) {
        sendError(res, 'PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof UnauthorizedPropertyAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }
}
