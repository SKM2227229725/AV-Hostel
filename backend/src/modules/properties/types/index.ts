import {
  PropertyType,
  GenderCategory,
  PropertyStatus,
  PropertyVerificationStatus,
  IGeoPoint,
} from '../../../database/models/properties/Property';

export interface SanitizedProperty {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  address: string;
  locality: string;
  city: string;
  geo?: IGeoPoint;
  propertyType: PropertyType;
  genderCategory: GenderCategory;
  description?: string;
  rules: string[];
  amenities: string[];
  status: PropertyStatus;
  verificationStatus: PropertyVerificationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
