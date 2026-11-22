import { Types } from 'mongoose';
import { EnquiryModel, IEnquiry, EnquiryStatus } from '../../../database/models/enquiries/Enquiry';
import { PropertyModel } from '../../../database/models/properties/Property';
import { UserModel } from '../../../database/models/users/User';
import { ROLE_KEYS, UserAuthorizationContext } from '../../../authorization/types';
import {
  SanitizedEnquiry,
  EnquiryPaginationInfo,
} from '../types/enquiry.types';
import { CreateEnquiryDto, UpdateEnquiryDto, EnquiryQueryDto } from '../validation/enquiry.validation';

export class EnquiryNotFoundError extends Error {
  constructor(message = 'Enquiry not found.') {
    super(message);
    this.name = 'EnquiryNotFoundError';
  }
}

export class IneligiblePropertyError extends Error {
  constructor(message = 'Enquiries can only be submitted for active, verified marketplace properties.') {
    super(message);
    this.name = 'IneligiblePropertyError';
  }
}

export class InvalidEnquiryWorkflowStateError extends Error {
  constructor(message = 'Invalid enquiry workflow transition.') {
    super(message);
    this.name = 'InvalidEnquiryWorkflowStateError';
  }
}

export class UnauthorizedEnquiryAccessError extends Error {
  constructor(message = 'Access denied: insufficient permission or scope to access this enquiry.') {
    super(message);
    this.name = 'UnauthorizedEnquiryAccessError';
  }
}

// Permitted transition map strictly adhering to SRS Table 10
// new → contacted → visit_scheduled → visited → converted / closed
const PERMITTED_ENQUIRY_TRANSITIONS: Record<EnquiryStatus, EnquiryStatus[]> = {
  new: ['contacted', 'visit_scheduled', 'closed'],
  contacted: ['visit_scheduled', 'visited', 'converted', 'closed'],
  visit_scheduled: ['visited', 'converted', 'closed'],
  visited: ['converted', 'closed'],
  converted: [],
  closed: [],
};

export class EnquiryService {
  /**
   * Create an enquiry for a published marketplace property (SRS §4.5, Table 22).
   */
  public static async createEnquiry(
    studentUserId: string,
    dto: CreateEnquiryDto
  ): Promise<SanitizedEnquiry> {
    if (!Types.ObjectId.isValid(studentUserId) || !Types.ObjectId.isValid(dto.propertyId)) {
      throw new Error('Invalid user or property identifier.');
    }

    const studentObjId = new Types.ObjectId(studentUserId);
    const propObjId = new Types.ObjectId(dto.propertyId);

    // Validate target property is active & verified on the public marketplace
    const property = await PropertyModel.findOne({
      _id: propObjId,
      isDeleted: { $ne: true },
    });

    if (!property) {
      throw new EnquiryNotFoundError('Property not found.');
    }

    if (property.status !== 'active' || property.verificationStatus !== 'verified') {
      throw new IneligiblePropertyError();
    }

    const enquiry = await EnquiryModel.create({
      studentId: studentObjId,
      propertyId: propObjId,
      message: dto.message.trim(),
      preferredMoveInDate: dto.preferredMoveInDate,
      status: 'new',
    });

    return {
      id: enquiry._id.toString(),
      studentId: enquiry.studentId.toString(),
      propertyId: enquiry.propertyId.toString(),
      preferredMoveInDate: enquiry.preferredMoveInDate,
      message: enquiry.message,
      status: enquiry.status,
      assignedTo: enquiry.assignedTo?.toString(),
      response: enquiry.response,
      property: {
        id: property._id.toString(),
        name: property.name,
        slug: property.slug,
        city: property.city,
        locality: property.locality,
      },
      createdAt: enquiry.createdAt,
      updatedAt: enquiry.updatedAt,
    };
  }

  /**
   * List enquiries visible within the caller's authorized scope (SRS Table 11, Table 22).
   */
  public static async listEnquiries(
    userContext: UserAuthorizationContext,
    query: EnquiryQueryDto
  ): Promise<{ enquiries: SanitizedEnquiry[]; pagination: EnquiryPaginationInfo }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const mongoFilter: Record<string, unknown> = {
      isDeleted: { $ne: true },
    };

    // 1. Role-based Scope Filtering (SRS Table 11)
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      // Student only sees their own enquiries
      mongoFilter.studentId = new Types.ObjectId(userContext.internalUserId);
    } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      // Owner only sees enquiries for properties they own
      const ownedProperties = await PropertyModel.find({
        ownerId: new Types.ObjectId(userContext.internalUserId),
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const ownedIds = ownedProperties.map((p) => p._id);
      if (ownedIds.length === 0) {
        return { enquiries: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      mongoFilter.propertyId = { $in: ownedIds };
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      // Platform Manager only sees enquiries in their assigned cities
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      if (assignedCities.length === 0) {
        return { enquiries: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      const cityProperties = await PropertyModel.find({
        city: { $in: assignedCities },
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const cityPropIds = cityProperties.map((p) => p._id);
      if (cityPropIds.length === 0) {
        return { enquiries: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      mongoFilter.propertyId = { $in: cityPropIds };
    } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      // Property Manager / Warden only sees enquiries for assigned properties
      const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
      if (assignedPropIds.length === 0) {
        return { enquiries: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      mongoFilter.propertyId = { $in: assignedPropIds.map((id) => new Types.ObjectId(id)) };
    } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Global monitor per Table 11
    } else {
      return { enquiries: [], pagination: { page, limit, total: 0, totalPages: 0 } };
    }

    // 2. Query filters
    if (query.propertyId) {
      const requestedPropId = new Types.ObjectId(query.propertyId);
      // Validate that requestedPropId does not violate role scope
      if (mongoFilter.propertyId && typeof mongoFilter.propertyId === 'object' && '$in' in mongoFilter.propertyId) {
        const allowedIds = (mongoFilter.propertyId as { $in: Types.ObjectId[] }).$in;
        if (!allowedIds.some((id) => id.equals(requestedPropId))) {
          return { enquiries: [], pagination: { page, limit, total: 0, totalPages: 0 } };
        }
      }
      mongoFilter.propertyId = requestedPropId;
    }

    if (query.status) {
      mongoFilter.status = query.status;
    }

    // 3. Paginated retrieval
    const [total, docs] = await Promise.all([
      EnquiryModel.countDocuments(mongoFilter),
      EnquiryModel.find(mongoFilter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    if (docs.length === 0) {
      return {
        enquiries: [],
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 },
      };
    }

    // Batch-populate properties & students
    const propIds = docs.map((d) => d.propertyId);
    const studentIds = docs.map((d) => d.studentId);

    const [props, students] = await Promise.all([
      PropertyModel.find({ _id: { $in: propIds } }).select('_id name slug city locality').lean(),
      UserModel.find({ _id: { $in: studentIds } }).select('_id displayName email phone').lean(),
    ]);

    const propsMap = new Map<string, (typeof props)[0]>();
    for (const p of props) propsMap.set(p._id.toString(), p);

    const studentsMap = new Map<string, (typeof students)[0]>();
    for (const s of students) studentsMap.set(s._id.toString(), s);

    const isStudentCaller = userContext.activeRole === ROLE_KEYS.STUDENT_TENANT;

    const results: SanitizedEnquiry[] = docs.map((doc) => {
      const p = propsMap.get(doc.propertyId.toString());
      const s = studentsMap.get(doc.studentId.toString());

      return {
        id: doc._id.toString(),
        studentId: doc.studentId.toString(),
        propertyId: doc.propertyId.toString(),
        preferredMoveInDate: doc.preferredMoveInDate,
        message: doc.message,
        status: doc.status,
        assignedTo: doc.assignedTo?.toString(),
        response: doc.response,
        property: p
          ? {
              id: p._id.toString(),
              name: p.name,
              slug: p.slug,
              city: p.city,
              locality: p.locality,
            }
          : undefined,
        student:
          !isStudentCaller && s
            ? {
                id: s._id.toString(),
                displayName: s.displayName || 'Prospective Student',
                email: s.email,
                phone: s.phone,
              }
            : undefined,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      };
    });

    const totalPages = Math.ceil(total / limit) || 0;

    return {
      enquiries: results,
      pagination: { page, limit, total, totalPages },
    };
  }

  /**
   * Retrieve a single enquiry by ID with scope enforcement (SRS Table 11, Table 22).
   */
  public static async getEnquiryById(
    enquiryId: string,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedEnquiry> {
    if (!Types.ObjectId.isValid(enquiryId)) {
      throw new EnquiryNotFoundError();
    }

    const enquiry = await EnquiryModel.findOne({
      _id: new Types.ObjectId(enquiryId),
      isDeleted: { $ne: true },
    }).lean();

    if (!enquiry) {
      throw new EnquiryNotFoundError();
    }

    // Role & Scope verification with 404 ID-probing mitigation
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      if (enquiry.studentId.toString() !== userContext.internalUserId) {
        throw new EnquiryNotFoundError();
      }
    } else {
      const property = await PropertyModel.findOne({
        _id: enquiry.propertyId,
        isDeleted: { $ne: true },
      }).lean();

      if (!property) {
        throw new EnquiryNotFoundError();
      }

      if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
        if (property.ownerId.toString() !== userContext.internalUserId) {
          throw new EnquiryNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
        const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedCities.includes(property.city)) {
          throw new EnquiryNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
        const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedPropIds.includes(property._id.toString())) {
          throw new EnquiryNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
        // Allowed
      } else {
        throw new EnquiryNotFoundError();
      }
    }

    const [prop, student] = await Promise.all([
      PropertyModel.findById(enquiry.propertyId).select('_id name slug city locality').lean(),
      UserModel.findById(enquiry.studentId).select('_id displayName email phone').lean(),
    ]);

    const isStudentCaller = userContext.activeRole === ROLE_KEYS.STUDENT_TENANT;

    return {
      id: enquiry._id.toString(),
      studentId: enquiry.studentId.toString(),
      propertyId: enquiry.propertyId.toString(),
      preferredMoveInDate: enquiry.preferredMoveInDate,
      message: enquiry.message,
      status: enquiry.status,
      assignedTo: enquiry.assignedTo?.toString(),
      response: enquiry.response,
      property: prop
        ? {
            id: prop._id.toString(),
            name: prop.name,
            slug: prop.slug,
            city: prop.city,
            locality: prop.locality,
          }
        : undefined,
      student:
        !isStudentCaller && student
          ? {
              id: student._id.toString(),
              displayName: student.displayName || 'Prospective Student',
              email: student.email,
              phone: student.phone,
            }
          : undefined,
      createdAt: enquiry.createdAt,
      updatedAt: enquiry.updatedAt,
    };
  }

  /**
   * Update enquiry status and response according to permitted workflow transitions (SRS Table 10, Table 22).
   */
  public static async updateEnquiry(
    enquiryId: string,
    dto: UpdateEnquiryDto,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedEnquiry> {
    if (!Types.ObjectId.isValid(enquiryId)) {
      throw new EnquiryNotFoundError();
    }

    const enquiry = await EnquiryModel.findOne({
      _id: new Types.ObjectId(enquiryId),
      isDeleted: { $ne: true },
    });

    if (!enquiry) {
      throw new EnquiryNotFoundError();
    }

    // Role & Scope verification
    const isStudentCaller = userContext.activeRole === ROLE_KEYS.STUDENT_TENANT;
    if (isStudentCaller) {
      if (enquiry.studentId.toString() !== userContext.internalUserId) {
        throw new EnquiryNotFoundError();
      }
      // Student can only close their own enquiry
      if (dto.status && dto.status !== 'closed') {
        throw new UnauthorizedEnquiryAccessError(
          'Students can only close their own enquiries.'
        );
      }
      if (dto.response || dto.assignedTo) {
        throw new UnauthorizedEnquiryAccessError(
          'Students cannot supply response notes or staff assignment.'
        );
      }
    } else {
      const property = await PropertyModel.findOne({
        _id: enquiry.propertyId,
        isDeleted: { $ne: true },
      }).lean();

      if (!property) {
        throw new EnquiryNotFoundError();
      }

      if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
        if (property.ownerId.toString() !== userContext.internalUserId) {
          throw new EnquiryNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
        const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedCities.includes(property.city)) {
          throw new EnquiryNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
        const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedPropIds.includes(property._id.toString())) {
          throw new EnquiryNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
        // Allowed
      } else {
        throw new EnquiryNotFoundError();
      }
    }

    // Permitted state transitions check (SRS Table 10)
    if (dto.status && dto.status !== enquiry.status) {
      const allowedNext = PERMITTED_ENQUIRY_TRANSITIONS[enquiry.status] || [];
      if (!allowedNext.includes(dto.status)) {
        throw new InvalidEnquiryWorkflowStateError(
          `Cannot transition enquiry from '${enquiry.status}' to '${dto.status}'. Allowed transitions: ${allowedNext.join(', ') || 'none (terminal state)'}.`
        );
      }
      enquiry.status = dto.status;
    }

    if (dto.response !== undefined) {
      enquiry.response = dto.response.trim();
    }

    if (dto.assignedTo !== undefined) {
      enquiry.assignedTo = new Types.ObjectId(dto.assignedTo);
    }

    await enquiry.save();

    return {
      id: enquiry._id.toString(),
      studentId: enquiry.studentId.toString(),
      propertyId: enquiry.propertyId.toString(),
      preferredMoveInDate: enquiry.preferredMoveInDate,
      message: enquiry.message,
      status: enquiry.status,
      assignedTo: enquiry.assignedTo?.toString(),
      response: enquiry.response,
      createdAt: enquiry.createdAt,
      updatedAt: enquiry.updatedAt,
    };
  }
}
