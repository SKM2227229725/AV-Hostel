import { Router } from 'express';
import { validate } from '../../../middleware/validate';
import { MarketplaceController } from '../controllers/marketplace.controller';
import {
  marketplaceQuerySchema,
  propertySlugParamSchema,
} from '../validation/marketplace.validation';

export const marketplaceRouter = Router();

// Public Marketplace Search & Filter: Publicly accessible property discovery (SRS §6.5, §7.5)
marketplaceRouter.get(
  '/properties',
  validate({ query: marketplaceQuerySchema }),
  MarketplaceController.searchProperties
);

// Public Marketplace Property Details: Publicly accessible approved property details by slug (SRS §6.5, §7.5)
marketplaceRouter.get(
  '/properties/:slug',
  validate({ params: propertySlugParamSchema }),
  MarketplaceController.getPropertyBySlug
);
