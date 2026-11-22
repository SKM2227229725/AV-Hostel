import { MarketplacePropertyCard } from './marketplace.types';

export interface SavedPropertyItem {
  id: string; // SavedProperty._id
  propertyId: string;
  savedAt: Date;
  isAvailable: boolean;
  property?: MarketplacePropertyCard;
  unavailableReason?: string;
}

export interface SavedPropertiesListResponse {
  savedProperties: SavedPropertyItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SavedPropertyStatusResponse {
  propertyId: string;
  isSaved: boolean;
  savedAt?: Date;
}
