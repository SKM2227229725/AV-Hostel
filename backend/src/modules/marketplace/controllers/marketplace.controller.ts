import { Request, Response, NextFunction } from 'express';
import {
  MarketplaceService,
  MarketplacePropertyNotFoundError,
} from '../services/marketplace.service';
import { MarketplaceQueryDto, PropertySlugParamDto } from '../validation/marketplace.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class MarketplaceController {
  /**
   * GET /api/v1/marketplace/properties
   * Public marketplace search and filter endpoint (SRS §6.5, §7.5).
   */
  public static async searchProperties(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = (req.validated?.query || req.query) as MarketplaceQueryDto;
      const result = await MarketplaceService.searchProperties(query);

      sendSuccess(res, result.properties, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/marketplace/properties/:slug
   * Public marketplace property details endpoint (SRS §6.5, §7.5).
   */
  public static async getPropertyBySlug(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const params = (req.validated?.params || req.params) as PropertySlugParamDto;
      const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;

      const property = await MarketplaceService.getPropertyBySlug(slug);
      sendSuccess(res, property, 200);
    } catch (error) {
      if (error instanceof MarketplacePropertyNotFoundError) {
        sendError(res, 'PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }
}
