import { Types } from 'mongoose';
import { SavedPropertyModel, ISavedProperty } from '../../../database/models/marketplace/SavedProperty';
import { PropertyModel, IProperty } from '../../../database/models/properties/Property';
import { BedModel } from '../../../database/models/inventory/Bed';
import {
  SavedPropertyItem,
  SavedPropertiesListResponse,
  SavedPropertyStatusResponse,
} from '../types/saved-property.types';
import { SavedPropertiesQueryDto } from '../validation/saved-property.validation';
import { MarketplacePropertyCard } from '../types/marketplace.types';

export class PropertyNotFoundError extends Error {
  constructor(message = 'Property not found.') {
    super(message);
    this.name = 'PropertyNotFoundError';
  }
}

export class IneligiblePropertyError extends Error {
  constructor(message = 'Only active, verified public marketplace properties can be saved.') {
    super(message);
    this.name = 'IneligiblePropertyError';
  }
}

export class SavedPropertyNotFoundError extends Error {
  constructor(message = 'Saved property record not found.') {
    super(message);
    this.name = 'SavedPropertyNotFoundError';
  }
}

export class SavedPropertyService {
  /**
   * Save a public, verified property for the authenticated Student/Tenant user (SRS Table 16, Table 22).
   * Enforces database-level uniqueness to prevent duplicate records.
   */
  public static async saveProperty(
    userId: string,
    propertyId: string
  ): Promise<{ id: string; propertyId: string; savedAt: Date; isNew: boolean }> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(propertyId)) {
      throw new PropertyNotFoundError();
    }

    const userObjId = new Types.ObjectId(userId);
    const propObjId = new Types.ObjectId(propertyId);

    // 1. Authoritative Property Verification & Listing Eligibility
    const property = await PropertyModel.findOne({
      _id: propObjId,
      isDeleted: { $ne: true },
    });

    if (!property) {
      throw new PropertyNotFoundError();
    }

    if (property.status !== 'active' || property.verificationStatus !== 'verified') {
      throw new IneligiblePropertyError();
    }

    // 2. Insert with database-enforced compound uniqueness
    try {
      const saved = await SavedPropertyModel.create({
        userId: userObjId,
        propertyId: propObjId,
      });

      return {
        id: saved._id.toString(),
        propertyId: saved.propertyId.toString(),
        savedAt: saved.createdAt,
        isNew: true,
      };
    } catch (err: any) {
      // Safe duplicate-key (E11000) error handling
      if (err.code === 11000) {
        const existing = await SavedPropertyModel.findOne({
          userId: userObjId,
          propertyId: propObjId,
        });

        if (existing) {
          return {
            id: existing._id.toString(),
            propertyId: existing.propertyId.toString(),
            savedAt: existing.createdAt,
            isNew: false,
          };
        }
      }
      throw err;
    }
  }

  /**
   * Remove a saved property for the authenticated user (SRS Table 22).
   * Only deletes the join record; does not modify or delete the underlying Property.
   */
  public static async removeSavedProperty(
    userId: string,
    propertyId: string
  ): Promise<{ message: string }> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(propertyId)) {
      throw new PropertyNotFoundError();
    }

    const userObjId = new Types.ObjectId(userId);
    const propObjId = new Types.ObjectId(propertyId);

    const deleted = await SavedPropertyModel.findOneAndDelete({
      userId: userObjId,
      propertyId: propObjId,
    });

    if (!deleted) {
      throw new SavedPropertyNotFoundError();
    }

    return {
      message: 'Property removed from saved properties successfully.',
    };
  }

  /**
   * Retrieve saved properties for the authenticated user with pagination (SRS Table 16).
   * Formats active properties as public marketplace listing cards without document or KYC leakage.
   */
  public static async getSavedProperties(
    userId: string,
    query: SavedPropertiesQueryDto
  ): Promise<SavedPropertiesListResponse> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new Error('Invalid user ID.');
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const userObjId = new Types.ObjectId(userId);

    const [total, savedRecords] = await Promise.all([
      SavedPropertyModel.countDocuments({ userId: userObjId }),
      SavedPropertyModel.find({ userId: userObjId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    if (savedRecords.length === 0) {
      return {
        savedProperties: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
      };
    }

    // Batch-query properties
    const propertyIds = savedRecords.map((r) => r.propertyId);
    const properties = await PropertyModel.find({
      _id: { $in: propertyIds },
    }).lean();

    const propertiesById = new Map<string, (typeof properties)[0]>();
    for (const p of properties) {
      propertiesById.set(p._id.toString(), p);
    }

    // Filter active and eligible properties for bed inventory query
    const eligiblePropIds = properties
      .filter((p) => p.status === 'active' && p.verificationStatus === 'verified' && !p.isDeleted)
      .map((p) => p._id);

    const beds = await BedModel.find({
      propertyId: { $in: eligiblePropIds },
      isDeleted: { $ne: true },
    })
      .select('propertyId status rentAmountMinor')
      .lean();

    const bedsByProperty = new Map<string, typeof beds>();
    for (const b of beds) {
      const key = b.propertyId.toString();
      const existing = bedsByProperty.get(key) || [];
      existing.push(b);
      bedsByProperty.set(key, existing);
    }

    // Build saved items
    const savedItems: SavedPropertyItem[] = savedRecords.map((record) => {
      const propIdStr = record.propertyId.toString();
      const p = propertiesById.get(propIdStr);

      const isEligible =
        p && p.status === 'active' && p.verificationStatus === 'verified' && !p.isDeleted;

      if (!isEligible) {
        return {
          id: record._id.toString(),
          propertyId: propIdStr,
          savedAt: record.createdAt,
          isAvailable: false,
          unavailableReason: 'This property is currently unavailable on the marketplace.',
        };
      }

      const pBeds = bedsByProperty.get(propIdStr) || [];
      const rentAmounts = pBeds.map((b) => b.rentAmountMinor);
      const availableBeds = pBeds.filter((b) => b.status === 'available').length;

      // Public images only (zero KYC / document exposure)
      const publicImages = (p.media || [])
        .filter((m) => m.category === 'image')
        .map((m) => ({
          id: m._id ? m._id.toString() : undefined,
          assetId: m.assetId,
          caption: m.caption,
          isCover: m.isCover,
        }));

      const propertyCard: MarketplacePropertyCard = {
        id: p._id.toString(),
        name: p.name,
        slug: p.slug,
        city: p.city,
        locality: p.locality,
        address: p.address,
        geo: p.geo
          ? { type: 'Point', coordinates: [p.geo.coordinates[0], p.geo.coordinates[1]] }
          : undefined,
        propertyType: p.propertyType,
        genderCategory: p.genderCategory,
        description: p.description,
        amenities: p.amenities || [],
        images: publicImages,
        pricing: {
          minRentAmountMinor: rentAmounts.length > 0 ? Math.min(...rentAmounts) : 0,
          maxRentAmountMinor: rentAmounts.length > 0 ? Math.max(...rentAmounts) : 0,
          currency: 'INR',
        },
        availability: {
          totalBeds: pBeds.length,
          availableBeds,
          hasAvailability: availableBeds > 0,
        },
        status: p.status,
        publishedAt: p.publishedAt,
      };

      return {
        id: record._id.toString(),
        propertyId: propIdStr,
        savedAt: record.createdAt,
        isAvailable: true,
        property: propertyCard,
      };
    });

    const totalPages = Math.ceil(total / limit) || 0;

    return {
      savedProperties: savedItems,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Check if a property is saved by the authenticated user.
   */
  public static async checkIsSaved(
    userId: string,
    propertyId: string
  ): Promise<SavedPropertyStatusResponse> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(propertyId)) {
      return { propertyId, isSaved: false };
    }

    const userObjId = new Types.ObjectId(userId);
    const propObjId = new Types.ObjectId(propertyId);

    const record = await SavedPropertyModel.findOne({
      userId: userObjId,
      propertyId: propObjId,
    }).lean();

    return {
      propertyId,
      isSaved: !!record,
      savedAt: record?.createdAt,
    };
  }
}
