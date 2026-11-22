import { Types } from 'mongoose';
import { VisitModel, IVisit, VisitStatus } from '../../../database/models/enquiries/Visit';
import { EnquiryModel } from '../../../database/models/enquiries/Enquiry';
import { PropertyModel } from '../../../database/models/properties/Property';
import { UserModel } from '../../../database/models/users/User';
import { ROLE_KEYS, UserAuthorizationContext } from '../../../authorization/types';
import { SanitizedVisit, VisitPaginationInfo } from '../types/visit.types';
import { CreateVisitDto, UpdateVisitDto, VisitQueryDto } from '../validation/visit.validation';

import { IneligiblePropertyError } from './enquiry.service';

export class VisitNotFoundError extends Error {
  constructor(message = 'Visit request not found.') {
    super(message);
    this.name = 'VisitNotFoundError';
  }
}

export class InvalidVisitWorkflowStateError extends Error {
  constructor(message = 'Invalid visit workflow transition.') {
    super(message);
    this.name = 'InvalidVisitWorkflowStateError';
  }
}

export class UnauthorizedVisitAccessError extends Error {
  constructor(message = 'Access denied: insufficient permission or scope to access this visit request.') {
    super(message);
    this.name = 'UnauthorizedVisitAccessError';
  }
}

// Permitted transition map strictly adhering to SRS Table 10
// requested → scheduled → completed / cancelled / no_show
const PERMITTED_VISIT_TRANSITIONS: Record<VisitStatus, VisitStatus[]> = {
  requested: ['scheduled', 'cancelled'],
  scheduled: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export class VisitService {
  /**
   * Request a visit for a published property (SRS §4.5, Table 22).
   */
  public static async createVisit(
    studentUserId: string,
    dto: CreateVisitDto
  ): Promise<SanitizedVisit> {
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
      throw new VisitNotFoundError('Property not found.');
    }

    if (property.status !== 'active' || property.verificationStatus !== 'verified') {
      throw new IneligiblePropertyError();
    }

    // Optional enquiry link validation
    let enquiryObjId: Types.ObjectId | undefined;
    if (dto.enquiryId) {
      if (!Types.ObjectId.isValid(dto.enquiryId)) {
        throw new Error('Invalid enquiry identifier.');
      }
      enquiryObjId = new Types.ObjectId(dto.enquiryId);
      const enquiry = await EnquiryModel.findOne({
        _id: enquiryObjId,
        studentId: studentObjId,
        propertyId: propObjId,
        isDeleted: { $ne: true },
      });
      if (!enquiry) {
        throw new Error('Linked enquiry does not belong to this student and property.');
      }
    }

    const visit = await VisitModel.create({
      enquiryId: enquiryObjId,
      studentId: studentObjId,
      propertyId: propObjId,
      requestedAt: dto.requestedAt,
      status: 'requested',
      notes: dto.notes?.trim(),
    });

    return {
      id: visit._id.toString(),
      enquiryId: visit.enquiryId?.toString(),
      studentId: visit.studentId.toString(),
      propertyId: visit.propertyId.toString(),
      requestedAt: visit.requestedAt,
      status: visit.status,
      notes: visit.notes,
      property: {
        id: property._id.toString(),
        name: property.name,
        slug: property.slug,
        city: property.city,
        locality: property.locality,
      },
      createdAt: visit.createdAt,
      updatedAt: visit.updatedAt,
    };
  }

  /**
   * List visit requests visible within the caller's authorized scope (SRS Table 11, Table 22).
   */
  public static async listVisits(
    userContext: UserAuthorizationContext,
    query: VisitQueryDto
  ): Promise<{ visits: SanitizedVisit[]; pagination: VisitPaginationInfo }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const mongoFilter: Record<string, unknown> = {
      isDeleted: { $ne: true },
    };

    // 1. Role-based Scope Filtering (SRS Table 11)
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      mongoFilter.studentId = new Types.ObjectId(userContext.internalUserId);
    } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      const ownedProperties = await PropertyModel.find({
        ownerId: new Types.ObjectId(userContext.internalUserId),
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const ownedIds = ownedProperties.map((p) => p._id);
      if (ownedIds.length === 0) {
        return { visits: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      mongoFilter.propertyId = { $in: ownedIds };
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      if (assignedCities.length === 0) {
        return { visits: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      const cityProperties = await PropertyModel.find({
        city: { $in: assignedCities },
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const cityPropIds = cityProperties.map((p) => p._id);
      if (cityPropIds.length === 0) {
        return { visits: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      mongoFilter.propertyId = { $in: cityPropIds };
    } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
      if (assignedPropIds.length === 0) {
        return { visits: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      mongoFilter.propertyId = { $in: assignedPropIds.map((id) => new Types.ObjectId(id)) };
    } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Global monitor
    } else {
      return { visits: [], pagination: { page, limit, total: 0, totalPages: 0 } };
    }

    // 2. Query filters
    if (query.propertyId) {
      const requestedPropId = new Types.ObjectId(query.propertyId);
      if (mongoFilter.propertyId && typeof mongoFilter.propertyId === 'object' && '$in' in mongoFilter.propertyId) {
        const allowedIds = (mongoFilter.propertyId as { $in: Types.ObjectId[] }).$in;
        if (!allowedIds.some((id) => id.equals(requestedPropId))) {
          return { visits: [], pagination: { page, limit, total: 0, totalPages: 0 } };
        }
      }
      mongoFilter.propertyId = requestedPropId;
    }

    if (query.status) {
      mongoFilter.status = query.status;
    }

    // 3. Paginated retrieval
    const [total, docs] = await Promise.all([
      VisitModel.countDocuments(mongoFilter),
      VisitModel.find(mongoFilter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    if (docs.length === 0) {
      return {
        visits: [],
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

    const results: SanitizedVisit[] = docs.map((doc) => {
      const p = propsMap.get(doc.propertyId.toString());
      const s = studentsMap.get(doc.studentId.toString());

      return {
        id: doc._id.toString(),
        enquiryId: doc.enquiryId?.toString(),
        studentId: doc.studentId.toString(),
        propertyId: doc.propertyId.toString(),
        requestedAt: doc.requestedAt,
        scheduledAt: doc.scheduledAt,
        status: doc.status,
        outcome: doc.outcome,
        notes: doc.notes,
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
      visits: results,
      pagination: { page, limit, total, totalPages },
    };
  }

  /**
   * Retrieve a single visit request by ID with scope enforcement (SRS Table 11, Table 22).
   */
  public static async getVisitById(
    visitId: string,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedVisit> {
    if (!Types.ObjectId.isValid(visitId)) {
      throw new VisitNotFoundError();
    }

    const visit = await VisitModel.findOne({
      _id: new Types.ObjectId(visitId),
      isDeleted: { $ne: true },
    }).lean();

    if (!visit) {
      throw new VisitNotFoundError();
    }

    // Role & Scope verification with 404 ID-probing mitigation
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      if (visit.studentId.toString() !== userContext.internalUserId) {
        throw new VisitNotFoundError();
      }
    } else {
      const property = await PropertyModel.findOne({
        _id: visit.propertyId,
        isDeleted: { $ne: true },
      }).lean();

      if (!property) {
        throw new VisitNotFoundError();
      }

      if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
        if (property.ownerId.toString() !== userContext.internalUserId) {
          throw new VisitNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
        const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedCities.includes(property.city)) {
          throw new VisitNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
        const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedPropIds.includes(property._id.toString())) {
          throw new VisitNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
        // Allowed
      } else {
        throw new VisitNotFoundError();
      }
    }

    const [prop, student] = await Promise.all([
      PropertyModel.findById(visit.propertyId).select('_id name slug city locality').lean(),
      UserModel.findById(visit.studentId).select('_id displayName email phone').lean(),
    ]);

    const isStudentCaller = userContext.activeRole === ROLE_KEYS.STUDENT_TENANT;

    return {
      id: visit._id.toString(),
      enquiryId: visit.enquiryId?.toString(),
      studentId: visit.studentId.toString(),
      propertyId: visit.propertyId.toString(),
      requestedAt: visit.requestedAt,
      scheduledAt: visit.scheduledAt,
      status: visit.status,
      outcome: visit.outcome,
      notes: visit.notes,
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
      createdAt: visit.createdAt,
      updatedAt: visit.updatedAt,
    };
  }

  /**
   * Schedule, complete, or cancel a visit request according to permitted workflow transitions (SRS Table 10, Table 22).
   */
  public static async updateVisit(
    visitId: string,
    dto: UpdateVisitDto,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedVisit> {
    if (!Types.ObjectId.isValid(visitId)) {
      throw new VisitNotFoundError();
    }

    const visit = await VisitModel.findOne({
      _id: new Types.ObjectId(visitId),
      isDeleted: { $ne: true },
    });

    if (!visit) {
      throw new VisitNotFoundError();
    }

    // Role & Scope verification
    const isStudentCaller = userContext.activeRole === ROLE_KEYS.STUDENT_TENANT;
    if (isStudentCaller) {
      if (visit.studentId.toString() !== userContext.internalUserId) {
        throw new VisitNotFoundError();
      }
      // Student can only cancel their own visit
      if (dto.status && dto.status !== 'cancelled') {
        throw new UnauthorizedVisitAccessError(
          'Students can only cancel their own visit requests.'
        );
      }
      if (dto.scheduledAt || dto.outcome) {
        throw new UnauthorizedVisitAccessError(
          'Students cannot confirm appointment scheduling or set visit outcomes.'
        );
      }
    } else {
      const property = await PropertyModel.findOne({
        _id: visit.propertyId,
        isDeleted: { $ne: true },
      }).lean();

      if (!property) {
        throw new VisitNotFoundError();
      }

      if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
        if (property.ownerId.toString() !== userContext.internalUserId) {
          throw new VisitNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
        const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedCities.includes(property.city)) {
          throw new VisitNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
        const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedPropIds.includes(property._id.toString())) {
          throw new VisitNotFoundError();
        }
      } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
        // Allowed
      } else {
        throw new VisitNotFoundError();
      }
    }

    // Permitted state transitions check (SRS Table 10)
    if (dto.status && dto.status !== visit.status) {
      const allowedNext = PERMITTED_VISIT_TRANSITIONS[visit.status] || [];
      if (!allowedNext.includes(dto.status)) {
        throw new InvalidVisitWorkflowStateError(
          `Cannot transition visit from '${visit.status}' to '${dto.status}'. Allowed transitions: ${allowedNext.join(', ') || 'none (terminal state)'}.`
        );
      }

      // If transitioning to scheduled, scheduledAt date must be provided
      if (dto.status === 'scheduled' && !dto.scheduledAt && !visit.scheduledAt) {
        throw new InvalidVisitWorkflowStateError(
          'A scheduled appointment date (scheduledAt) is required when confirming a visit.'
        );
      }

      visit.status = dto.status;
    }

    if (dto.scheduledAt !== undefined) {
      visit.scheduledAt = dto.scheduledAt;
    }

    if (dto.outcome !== undefined) {
      visit.outcome = dto.outcome.trim();
    }

    if (dto.notes !== undefined) {
      visit.notes = dto.notes.trim();
    }

    await visit.save();

    // Synchronize Enquiry Workflow (Table 10: new → contacted → visit_scheduled → visited)
    if (visit.enquiryId) {
      if (visit.status === 'scheduled') {
        await EnquiryModel.findOneAndUpdate(
          {
            _id: visit.enquiryId,
            status: { $in: ['new', 'contacted'] },
            isDeleted: { $ne: true },
          },
          { $set: { status: 'visit_scheduled' } }
        );
      } else if (visit.status === 'completed') {
        await EnquiryModel.findOneAndUpdate(
          {
            _id: visit.enquiryId,
            status: 'visit_scheduled',
            isDeleted: { $ne: true },
          },
          { $set: { status: 'visited' } }
        );
      }
    }

    return {
      id: visit._id.toString(),
      enquiryId: visit.enquiryId?.toString(),
      studentId: visit.studentId.toString(),
      propertyId: visit.propertyId.toString(),
      requestedAt: visit.requestedAt,
      scheduledAt: visit.scheduledAt,
      status: visit.status,
      outcome: visit.outcome,
      notes: visit.notes,
      createdAt: visit.createdAt,
      updatedAt: visit.updatedAt,
    };
  }
}
