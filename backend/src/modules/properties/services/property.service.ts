import { Types } from 'mongoose';
import {
  PropertyModel,
  IProperty,
} from '../../../database/models/properties/Property';
import { ROLE_KEYS, UserAuthorizationContext } from '../../../authorization/types';
import { SanitizedProperty, PaginationInfo } from '../types';
import {
  CreatePropertyDto,
  UpdatePropertyDto,
  PropertyQueryDto,
} from '../validation/property.validation';

export class PropertyNotFoundError extends Error {
  constructor(message = 'Property not found.') {
    super(message);
    this.name = 'PropertyNotFoundError';
  }
}

export class UnauthorizedPropertyAccessError extends Error {
  constructor(message = 'Access denied: insufficient permission or scope to access this property.') {
    super(message);
    this.name = 'UnauthorizedPropertyAccessError';
  }
}

/**
 * Escapes special regex characters for safe use in MongoDB regex search.
 */
function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

/**
 * Transforms an arbitrary string into a URL-friendly slug.
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with -
    .replace(/^-+|-+$/g, '') // Trim leading and trailing hyphens
    .replace(/--+/g, '-'); // Collapse multiple hyphens
}

export function sanitizeProperty(doc: IProperty): SanitizedProperty {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    name: doc.name,
    slug: doc.slug,
    address: doc.address,
    locality: doc.locality,
    city: doc.city,
    geo: doc.geo ? { type: doc.geo.type, coordinates: [doc.geo.coordinates[0], doc.geo.coordinates[1]] } : undefined,
    propertyType: doc.propertyType,
    genderCategory: doc.genderCategory,
    description: doc.description || undefined,
    rules: doc.rules || [],
    amenities: doc.amenities || [],
    status: doc.status,
    verificationStatus: doc.verificationStatus,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class PropertyService {
  /**
   * Generates a collision-resistant unique slug based on property name and city.
   */
  public static async generateUniqueSlug(name: string, city: string): Promise<string> {
    const baseSlug = slugify(`${name}-${city}`);
    let candidate = baseSlug || 'property';
    let counter = 1;

    while (await PropertyModel.exists({ slug: candidate })) {
      counter++;
      candidate = `${baseSlug}-${counter}`;
    }

    return candidate;
  }

  /**
   * Create a new property draft under the authenticated Owner's identity (SRS §4.4, §7.4).
   */
  public static async createProperty(
    ownerUserId: string,
    dto: CreatePropertyDto
  ): Promise<SanitizedProperty> {
    if (!Types.ObjectId.isValid(ownerUserId)) {
      throw new Error('Invalid owner user ID.');
    }

    const slug = await this.generateUniqueSlug(dto.name, dto.city);

    const property = await PropertyModel.create({
      ownerId: new Types.ObjectId(ownerUserId),
      name: dto.name.trim(),
      slug,
      address: dto.address.trim(),
      locality: dto.locality.trim(),
      city: dto.city.trim(),
      geo: dto.geo ? { type: 'Point', coordinates: dto.geo.coordinates } : undefined,
      propertyType: dto.propertyType || 'hostel',
      genderCategory: dto.genderCategory || 'coed',
      description: dto.description?.trim(),
      rules: dto.rules || [],
      amenities: dto.amenities || [],
      status: 'draft',
      verificationStatus: 'unverified',
    });

    return sanitizeProperty(property);
  }

  /**
   * List properties visible to the authenticated user adhering strictly to scope isolation (SRS §5.3, §7.4).
   */
  public static async listProperties(
    userContext: UserAuthorizationContext,
    query: PropertyQueryDto
  ): Promise<{ properties: SanitizedProperty[]; pagination: PaginationInfo }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const mongoFilter: Record<string, unknown> = {
      isDeleted: { $ne: true },
    };

    // 1. Scope isolation
    if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      // Owner strictly sees only properties they own
      mongoFilter.ownerId = new Types.ObjectId(userContext.internalUserId);
    } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Super Admin with platform_all scope can view all properties
      // No filter restriction
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      // Platform Manager with assigned_city scope
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      mongoFilter.city = { $in: assignedCities };
    } else {
      // Other roles have no listing authority through this endpoint
      return {
        properties: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }

    // 2. Query filters
    if (query.status) {
      mongoFilter.status = query.status;
    }

    if (query.city) {
      mongoFilter.city = query.city.trim();
    }

    if (query.search) {
      const safeSearch = escapeRegex(query.search.trim());
      const searchRegex = new RegExp(safeSearch, 'i');
      mongoFilter.$or = [
        { name: { $regex: searchRegex } },
        { locality: { $regex: searchRegex } },
        { city: { $regex: searchRegex } },
        { address: { $regex: searchRegex } },
      ];
    }

    // 3. Paginated execution
    const [total, docs] = await Promise.all([
      PropertyModel.countDocuments(mongoFilter),
      PropertyModel.find(mongoFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    const totalPages = Math.ceil(total / limit) || 0;

    return {
      properties: docs.map(sanitizeProperty),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Retrieve details of a single property with ownership and ID guessing mitigation (SRS §5.3, §7.4).
   */
  public static async getPropertyById(
    propertyId: string,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedProperty> {
    if (!Types.ObjectId.isValid(propertyId)) {
      throw new PropertyNotFoundError();
    }

    const property = await PropertyModel.findOne({
      _id: new Types.ObjectId(propertyId),
      isDeleted: { $ne: true },
    });

    if (!property) {
      throw new PropertyNotFoundError();
    }

    // Authorization & Scope check
    if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      if (property.ownerId.toString() !== userContext.internalUserId) {
        // Return 404 to mitigate ID probing / guessing (SRS §5.3)
        throw new PropertyNotFoundError();
      }
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedCities.includes(property.city)) {
        throw new PropertyNotFoundError();
      }
    } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Allowed under platform_all
    } else {
      throw new PropertyNotFoundError();
    }

    return sanitizeProperty(property);
  }

  /**
   * Update permitted fields of a property draft (SRS §4.4, §7.4).
   */
  public static async updateProperty(
    propertyId: string,
    dto: UpdatePropertyDto,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedProperty> {
    if (!Types.ObjectId.isValid(propertyId)) {
      throw new PropertyNotFoundError();
    }

    const property = await PropertyModel.findOne({
      _id: new Types.ObjectId(propertyId),
      isDeleted: { $ne: true },
    });

    if (!property) {
      throw new PropertyNotFoundError();
    }

    // Ownership check: only property owner can update property details
    if (
      userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER &&
      property.ownerId.toString() !== userContext.internalUserId
    ) {
      throw new PropertyNotFoundError();
    }

    // If user is neither owner nor Super Admin, deny
    if (
      userContext.activeRole !== ROLE_KEYS.HOSTEL_OWNER &&
      userContext.activeRole !== ROLE_KEYS.SUPER_ADMIN
    ) {
      throw new PropertyNotFoundError();
    }

    // Update editable fields
    if (dto.name !== undefined && dto.name.trim() !== property.name) {
      property.name = dto.name.trim();
      // Regenerate unique slug when name changes
      property.slug = await this.generateUniqueSlug(property.name, dto.city || property.city);
    }

    if (dto.address !== undefined) property.address = dto.address.trim();
    if (dto.locality !== undefined) property.locality = dto.locality.trim();
    if (dto.city !== undefined) property.city = dto.city.trim();
    if (dto.geo !== undefined) {
      property.geo = { type: 'Point', coordinates: dto.geo.coordinates };
    }
    if (dto.propertyType !== undefined) property.propertyType = dto.propertyType;
    if (dto.genderCategory !== undefined) property.genderCategory = dto.genderCategory;
    if (dto.description !== undefined) property.description = dto.description.trim();
    if (dto.rules !== undefined) property.rules = dto.rules;
    if (dto.amenities !== undefined) property.amenities = dto.amenities;
    if (dto.status !== undefined) property.status = dto.status;

    await property.save();
    return sanitizeProperty(property);
  }
}
