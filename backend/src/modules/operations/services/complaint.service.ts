import { Types } from 'mongoose';
import {
  ComplaintModel,
  IComplaint,
  ComplaintStatus,
} from '../../../database/models/operations/Complaint';
import {
  ComplaintEventModel,
  IComplaintEvent,
} from '../../../database/models/operations/ComplaintEvent';
import { PropertyModel } from '../../../database/models/properties/Property';
import { TenantModel } from '../../../database/models/tenants/Tenant';
import { UserAuthorizationContext, ROLE_KEYS } from '../../../authorization/types';
import {
  SanitizedComplaint,
  SanitizedComplaintEvent,
  ComplaintListResponse,
} from '../types/complaint.types';
import {
  CreateComplaintDto,
  UpdateComplaintDto,
  AddComplaintEventDto,
  ComplaintQueryDto,
} from '../validation/complaint.validation';

export class ComplaintNotFoundError extends Error {
  constructor(message = 'Complaint record not found.') {
    super(message);
    this.name = 'ComplaintNotFoundError';
  }
}

export class InvalidComplaintStateError extends Error {
  constructor(message = 'Invalid complaint state transition.') {
    super(message);
    this.name = 'InvalidComplaintStateError';
  }
}

export class UnauthorizedComplaintActionError extends Error {
  constructor(message = 'You are not authorized to perform this action on complaint records.') {
    super(message);
    this.name = 'UnauthorizedComplaintActionError';
  }
}

export class ComplaintService {
  /**
   * Format a complaint event into a sanitized DTO.
   */
  public static sanitizeComplaintEvent(event: IComplaintEvent): SanitizedComplaintEvent {
    return {
      id: event._id.toString(),
      complaintId: event.complaintId.toString(),
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      eventType: event.eventType,
      actorId: event.actorId.toString(),
      actorRole: event.actorRole,
      note: event.note,
      occurredAt: event.occurredAt,
    };
  }

  /**
   * Format a complaint document into a sanitized DTO.
   */
  public static sanitizeComplaint(
    complaint: IComplaint,
    events?: IComplaintEvent[],
    property?: any,
    tenant?: any,
    assignedUser?: any
  ): SanitizedComplaint {
    return {
      id: complaint._id.toString(),
      complaintNumber: complaint.complaintNumber,
      title: complaint.title,
      description: complaint.description,
      category: complaint.category,
      priority: complaint.priority,
      status: complaint.status,
      propertyId: complaint.propertyId.toString(),
      tenantId: complaint.tenantId.toString(),
      roomId: complaint.roomId?.toString(),
      bedId: complaint.bedId?.toString(),
      assignedTo: assignedUser
        ? {
            id: assignedUser._id ? assignedUser._id.toString() : assignedUser.id,
            fullName: assignedUser.profile?.fullName || assignedUser.fullName,
            email: assignedUser.email,
          }
        : complaint.assignedTo
        ? { id: complaint.assignedTo.toString() }
        : undefined,
      assignedAt: complaint.assignedAt,
      attachments: complaint.attachments || [],
      resolutionNotes: complaint.resolutionNotes,
      resolvedAt: complaint.resolvedAt,
      resolvedBy: complaint.resolvedBy?.toString(),
      closedAt: complaint.closedAt,
      closedBy: complaint.closedBy?.toString(),
      reopenedAt: complaint.reopenedAt,
      reopenReason: complaint.reopenReason,
      createdBy: complaint.createdBy.toString(),
      property: property
        ? {
            id: property._id ? property._id.toString() : property.id,
            name: property.name,
            slug: property.slug,
            city: property.city,
          }
        : undefined,
      tenant: tenant
        ? {
            id: tenant._id ? tenant._id.toString() : tenant.id,
            fullName: tenant.profileSnapshot?.fullName || 'Resident',
            email: tenant.profileSnapshot?.email || '',
            phone: tenant.profileSnapshot?.phone,
          }
        : undefined,
      events: events ? events.map(this.sanitizeComplaintEvent) : undefined,
      createdAt: complaint.createdAt,
      updatedAt: complaint.updatedAt,
    };
  }

  /**
   * Generate unique complaint number (e.g. CMP-YYYYMM-XXXX).
   */
  private static generateComplaintNumber(): string {
    const now = new Date();
    const yearMonth = now.toISOString().slice(0, 7).replace('-', '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const timestampMillis = Date.now().toString().slice(-4);
    return `CMP-${yearMonth}-${timestampMillis}${randomSuffix}`;
  }

  /**
   * Create complaint (SRS §7.6 Table 23 POST /api/v1/complaints).
   */
  public static async createComplaint(
    userContext: UserAuthorizationContext,
    dto: CreateComplaintDto
  ): Promise<SanitizedComplaint> {
    if (!Types.ObjectId.isValid(dto.propertyId)) {
      throw new Error('Invalid Property ID format.');
    }

    const propObjId = new Types.ObjectId(dto.propertyId);

    // Verify property existence
    const property = await PropertyModel.findOne({
      _id: propObjId,
      isDeleted: { $ne: true },
    }).lean();

    if (!property) {
      throw new Error('Property not found.');
    }

    let tenantObjId: Types.ObjectId;

    // Resolve tenant based on role
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const myTenant = await TenantModel.findOne({
        userId: new Types.ObjectId(userContext.internalUserId),
        propertyId: propObjId,
        isDeleted: { $ne: true },
      }).lean();

      if (!myTenant) {
        throw new Error('You do not have an active tenancy record at this property.');
      }
      tenantObjId = myTenant._id;
    } else {
      // Owner, PM, Warden, Admin creating on behalf of tenant
      if (!dto.tenantId || !Types.ObjectId.isValid(dto.tenantId)) {
        throw new Error('Tenant ID is required when logging a complaint on behalf of a resident.');
      }
      tenantObjId = new Types.ObjectId(dto.tenantId);

      // Verify tenant belongs to property
      const tenant = await TenantModel.findOne({
        _id: tenantObjId,
        propertyId: propObjId,
        isDeleted: { $ne: true },
      }).lean();

      if (!tenant) {
        throw new Error('Tenant does not exist or does not belong to this property.');
      }

      // Scope check for staff/owner
      if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
        if (property.ownerId.toString() !== userContext.internalUserId) {
          throw new UnauthorizedComplaintActionError('You do not own this property.');
        }
      } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
        const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedCities.includes(property.city)) {
          throw new UnauthorizedComplaintActionError('Property is outside your assigned city scope.');
        }
      } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
        const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
        if (!assignedPropIds.includes(property._id.toString())) {
          throw new UnauthorizedComplaintActionError('Property is not within your assigned property scope.');
        }
      }
    }

    const complaintNumber = this.generateComplaintNumber();

    const complaint = await ComplaintModel.create({
      complaintNumber,
      title: dto.title,
      description: dto.description,
      category: dto.category || 'other',
      priority: dto.priority || 'medium',
      status: 'open',
      propertyId: propObjId,
      tenantId: tenantObjId,
      roomId: dto.roomId ? new Types.ObjectId(dto.roomId) : undefined,
      bedId: dto.bedId ? new Types.ObjectId(dto.bedId) : undefined,
      attachments: dto.attachments || [],
      createdBy: new Types.ObjectId(userContext.internalUserId),
      isDeleted: false,
    });

    // Create append-only event
    const event = await ComplaintEventModel.create({
      complaintId: complaint._id,
      fromStatus: undefined,
      toStatus: 'open',
      eventType: 'created',
      actorId: new Types.ObjectId(userContext.internalUserId),
      actorRole: userContext.activeRole,
      note: 'Complaint created.',
      occurredAt: new Date(),
    });

    return this.sanitizeComplaint(
      complaint.toObject() as IComplaint,
      [event.toObject() as IComplaintEvent],
      property
    );
  }

  /**
   * List complaints visible within caller's scope (SRS §7.6 Table 23 GET /api/v1/complaints).
   */
  public static async listComplaints(
    userContext: UserAuthorizationContext,
    query: ComplaintQueryDto
  ): Promise<ComplaintListResponse> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {
      isDeleted: { $ne: true },
    };

    if (query.status) {
      filter.status = query.status;
    }
    if (query.category) {
      filter.category = query.category;
    }
    if (query.priority) {
      filter.priority = query.priority;
    }
    if (query.assignedTo) {
      filter.assignedTo = new Types.ObjectId(query.assignedTo);
    }

    // Role-based scope filtering
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const myTenants = await TenantModel.find({
        userId: new Types.ObjectId(userContext.internalUserId),
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const tenantIds = myTenants.map((t) => t._id);
      filter.$or = [
        { tenantId: { $in: tenantIds } },
        { createdBy: new Types.ObjectId(userContext.internalUserId) },
      ];
    } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      const ownedProperties = await PropertyModel.find({
        ownerId: new Types.ObjectId(userContext.internalUserId),
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const ownedPropIds = ownedProperties.map((p) => p._id);
      if (query.propertyId) {
        const requestedPropId = new Types.ObjectId(query.propertyId);
        if (!ownedPropIds.some((id) => id.equals(requestedPropId))) {
          return {
            complaints: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
          };
        }
        filter.propertyId = requestedPropId;
      } else {
        filter.propertyId = { $in: ownedPropIds };
      }

      if (query.tenantId) {
        filter.tenantId = new Types.ObjectId(query.tenantId);
      }
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      const cityProperties = await PropertyModel.find({
        city: { $in: assignedCities },
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const cityPropIds = cityProperties.map((p) => p._id);
      if (query.propertyId) {
        const requestedPropId = new Types.ObjectId(query.propertyId);
        if (!cityPropIds.some((id) => id.equals(requestedPropId))) {
          return {
            complaints: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
          };
        }
        filter.propertyId = requestedPropId;
      } else {
        filter.propertyId = { $in: cityPropIds };
      }

      if (query.tenantId) {
        filter.tenantId = new Types.ObjectId(query.tenantId);
      }
    } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      const assignedPropIds = (userContext.activeRoleAssignment.scopeIds || []).map(
        (id) => new Types.ObjectId(id)
      );

      if (query.propertyId) {
        const requestedPropId = new Types.ObjectId(query.propertyId);
        if (!assignedPropIds.some((id) => id.equals(requestedPropId))) {
          return {
            complaints: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
          };
        }
        filter.propertyId = requestedPropId;
      } else {
        filter.propertyId = { $in: assignedPropIds };
      }

      if (query.tenantId) {
        filter.tenantId = new Types.ObjectId(query.tenantId);
      }
    } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      if (query.propertyId) {
        filter.propertyId = new Types.ObjectId(query.propertyId);
      }
      if (query.tenantId) {
        filter.tenantId = new Types.ObjectId(query.tenantId);
      }
    } else {
      return {
        complaints: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }

    const [docs, total] = await Promise.all([
      ComplaintModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('propertyId', 'name slug city')
        .populate('tenantId', 'profileSnapshot')
        .populate('assignedTo', 'email')
        .lean(),
      ComplaintModel.countDocuments(filter),
    ]);

    const complaints = docs.map((doc: any) =>
      this.sanitizeComplaint(
        doc as IComplaint,
        undefined,
        doc.propertyId,
        doc.tenantId,
        doc.assignedTo
      )
    );

    return {
      complaints,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single complaint detail with events timeline (anti-probing 404).
   */
  public static async getComplaintById(
    userContext: UserAuthorizationContext,
    complaintId: string
  ): Promise<SanitizedComplaint> {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const complaint = await ComplaintModel.findOne({
      _id: new Types.ObjectId(complaintId),
      isDeleted: { $ne: true },
    })
      .populate('propertyId', 'name slug city ownerId')
      .populate('tenantId', 'userId profileSnapshot status')
      .populate('assignedTo', 'email');

    if (!complaint) {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    // Verify scope
    const property: any = complaint.propertyId;
    const tenant: any = complaint.tenantId;

    if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Allowed
    } else if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const isOwnerOrResident =
        (tenant?.userId && tenant.userId.toString() === userContext.internalUserId) ||
        complaint.createdBy.toString() === userContext.internalUserId;
      if (!isOwnerOrResident) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      if (property.ownerId.toString() !== userContext.internalUserId) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedCities.includes(property.city)) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedPropIds.includes(property._id.toString())) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const events = await ComplaintEventModel.find({
      complaintId: complaint._id,
    })
      .sort({ occurredAt: 1 })
      .lean();

    return this.sanitizeComplaint(
      complaint.toObject() as IComplaint,
      events as IComplaintEvent[],
      property,
      tenant,
      complaint.assignedTo
    );
  }

  /**
   * Update complaint status, assignment, or resolution (SRS line 354: open -> assigned -> in_progress -> resolved -> closed; reopen with reason and history).
   */
  public static async updateComplaint(
    userContext: UserAuthorizationContext,
    complaintId: string,
    dto: UpdateComplaintDto
  ): Promise<SanitizedComplaint> {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const complaint = await ComplaintModel.findOne({
      _id: new Types.ObjectId(complaintId),
      isDeleted: { $ne: true },
    })
      .populate('propertyId', 'name slug city ownerId')
      .populate('tenantId', 'userId profileSnapshot status')
      .populate('assignedTo', 'email');

    if (!complaint) {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const property: any = complaint.propertyId;
    const tenant: any = complaint.tenantId;

    // Authorization & Scope check
    const isStudentTenant = userContext.activeRole === ROLE_KEYS.STUDENT_TENANT;
    if (isStudentTenant) {
      const isOwnerOrResident =
        (tenant?.userId && tenant.userId.toString() === userContext.internalUserId) ||
        complaint.createdBy.toString() === userContext.internalUserId;
      if (!isOwnerOrResident) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }

      // Student permissions on update: can only reopen resolved/closed complaints or add notes
      if (dto.status && dto.status !== 'open') {
        throw new UnauthorizedComplaintActionError(
          'Students/Tenants can only reopen resolved or closed complaints.'
        );
      }
      if (dto.assignedTo) {
        throw new UnauthorizedComplaintActionError('Students/Tenants cannot assign complaints.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      if (property.ownerId.toString() !== userContext.internalUserId) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedCities.includes(property.city)) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedPropIds.includes(property._id.toString())) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Allowed
    } else {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const fromStatus = complaint.status;
    let toStatus = fromStatus;
    const actorId = new Types.ObjectId(userContext.internalUserId);

    // State machine validation (SRS line 354: open -> assigned -> in_progress -> resolved -> closed; reopen with reason and history)
    if (dto.status && dto.status !== fromStatus) {
      const nextStatus = dto.status;

      if (nextStatus === 'open') {
        // Reopening from resolved or closed
        if (fromStatus !== 'resolved' && fromStatus !== 'closed') {
          throw new InvalidComplaintStateError(
            `Cannot reopen complaint from '${fromStatus}' status. Only resolved or closed complaints can be reopened.`
          );
        }
        if (!dto.reopenReason || dto.reopenReason.trim().length < 3) {
          throw new InvalidComplaintStateError(
            'Reopening a complaint requires a valid reopenReason (minimum 3 characters).'
          );
        }
        complaint.status = 'open';
        complaint.reopenedAt = new Date();
        complaint.reopenReason = dto.reopenReason.trim();
        toStatus = 'open';
      } else if (nextStatus === 'assigned') {
        complaint.status = 'assigned';
        toStatus = 'assigned';
      } else if (nextStatus === 'in_progress') {
        complaint.status = 'in_progress';
        toStatus = 'in_progress';
      } else if (nextStatus === 'resolved') {
        complaint.status = 'resolved';
        complaint.resolvedAt = new Date();
        complaint.resolvedBy = actorId;
        if (dto.resolutionNotes) {
          complaint.resolutionNotes = dto.resolutionNotes.trim();
        }
        toStatus = 'resolved';
      } else if (nextStatus === 'closed') {
        complaint.status = 'closed';
        complaint.closedAt = new Date();
        complaint.closedBy = actorId;
        toStatus = 'closed';
      }
    }

    // Assignment
    if (dto.assignedTo) {
      complaint.assignedTo = new Types.ObjectId(dto.assignedTo);
      complaint.assignedAt = new Date();
      if (complaint.status === 'open') {
        complaint.status = 'assigned';
        toStatus = 'assigned';
      }
    }

    if (dto.priority) {
      complaint.priority = dto.priority;
    }

    if (dto.resolutionNotes && complaint.status === 'resolved') {
      complaint.resolutionNotes = dto.resolutionNotes.trim();
    }

    await complaint.save();

    // Append event
    const eventType =
      toStatus === 'open' && (fromStatus === 'resolved' || fromStatus === 'closed')
        ? 'reopened'
        : toStatus === 'resolved'
        ? 'resolved'
        : toStatus === 'closed'
        ? 'closed'
        : dto.assignedTo
        ? 'assigned'
        : fromStatus !== toStatus
        ? 'status_changed'
        : 'note_added';

    await ComplaintEventModel.create({
      complaintId: complaint._id,
      fromStatus,
      toStatus,
      eventType,
      actorId,
      actorRole: userContext.activeRole,
      note: dto.note || dto.reopenReason || dto.resolutionNotes || `Status updated to ${toStatus}.`,
      occurredAt: new Date(),
    });

    const events = await ComplaintEventModel.find({ complaintId: complaint._id })
      .sort({ occurredAt: 1 })
      .lean();

    return this.sanitizeComplaint(
      complaint.toObject() as IComplaint,
      events as IComplaintEvent[],
      property,
      tenant,
      complaint.assignedTo
    );
  }

  /**
   * Add note or message to complaint timeline (SRS §7.6 POST /api/v1/complaints/:id/events).
   */
  public static async addEventNote(
    userContext: UserAuthorizationContext,
    complaintId: string,
    dto: AddComplaintEventDto
  ): Promise<SanitizedComplaintEvent> {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const complaint = await ComplaintModel.findOne({
      _id: new Types.ObjectId(complaintId),
      isDeleted: { $ne: true },
    })
      .populate('propertyId', 'name slug city ownerId')
      .populate('tenantId', 'userId profileSnapshot status');

    if (!complaint) {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const property: any = complaint.propertyId;
    const tenant: any = complaint.tenantId;

    if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Allowed
    } else if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const isOwnerOrResident =
        (tenant?.userId && tenant.userId.toString() === userContext.internalUserId) ||
        complaint.createdBy.toString() === userContext.internalUserId;
      if (!isOwnerOrResident) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      if (property.ownerId.toString() !== userContext.internalUserId) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      const assignedCities = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedCities.includes(property.city)) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      const assignedPropIds = userContext.activeRoleAssignment.scopeIds || [];
      if (!assignedPropIds.includes(property._id.toString())) {
        throw new ComplaintNotFoundError('Complaint record not found.');
      }
    } else {
      throw new ComplaintNotFoundError('Complaint record not found.');
    }

    const event = await ComplaintEventModel.create({
      complaintId: complaint._id,
      fromStatus: complaint.status,
      toStatus: complaint.status,
      eventType: 'note_added',
      actorId: new Types.ObjectId(userContext.internalUserId),
      actorRole: userContext.activeRole,
      note: dto.note.trim(),
      occurredAt: new Date(),
    });

    return this.sanitizeComplaintEvent(event.toObject() as IComplaintEvent);
  }
}
