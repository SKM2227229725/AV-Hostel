import { Types } from 'mongoose';
import {
  AttendanceModel,
} from '../../../database/models/operations/Attendance';
import { PropertyModel } from '../../../database/models/properties/Property';
import { TenantModel } from '../../../database/models/tenants/Tenant';
import { UserAuthorizationContext, ROLE_KEYS } from '../../../authorization/types';
import {
  SanitizedAttendance,
  AttendanceListResponse,
  BulkAttendanceResponse,
  MarkAttendanceDto,
  BulkMarkAttendanceDto,
  AttendanceQueryDto,
} from '../types/attendance.types';

export class AttendanceNotFoundError extends Error {
  constructor(message = 'Attendance record not found.') {
    super(message);
    this.name = 'AttendanceNotFoundError';
  }
}

export class UnauthorizedAttendanceActionError extends Error {
  constructor(message = 'You are not authorized to perform this action on attendance records.') {
    super(message);
    this.name = 'UnauthorizedAttendanceActionError';
  }
}

export class AttendanceService {
  /**
   * Format attendance document into a sanitized DTO.
   */
  public static sanitizeAttendance(record: any): SanitizedAttendance {
    return {
      id: record._id.toString(),
      propertyId: record.propertyId.toString(),
      tenantId: record.tenantId.toString(),
      date: record.date,
      status: record.status,
      remarks: record.remarks,
      markedBy: record.markedBy.toString(),
      property: record.propertyId && record.propertyId.name
        ? {
            id: record.propertyId._id ? record.propertyId._id.toString() : record.propertyId.toString(),
            name: record.propertyId.name,
            city: record.propertyId.city,
          }
        : undefined,
      tenant: record.tenantId && record.tenantId.profileSnapshot
        ? {
            id: record.tenantId._id ? record.tenantId._id.toString() : record.tenantId.toString(),
            fullName: record.tenantId.profileSnapshot.fullName,
            phone: record.tenantId.profileSnapshot.phone,
          }
        : undefined,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  /**
   * Check whether user has access to a property.
   */
  private static async canAccessProperty(
    userContext: UserAuthorizationContext,
    propertyId: Types.ObjectId
  ): Promise<boolean> {
    if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
      return true;
    }

    if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
      const property = await PropertyModel.findOne({
        _id: propertyId,
        ownerId: new Types.ObjectId(userContext.internalUserId),
        isDeleted: { $ne: true },
      }).lean();
      return !!property;
    }

    if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
      const assignedProps = userContext.activeRoleAssignment?.scopeIds || [];
      return assignedProps.some((id: string) => id === propertyId.toString());
    }

    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const tenant = await TenantModel.findOne({
        userId: new Types.ObjectId(userContext.internalUserId),
        propertyId,
        isDeleted: { $ne: true },
      }).lean();
      return !!tenant;
    }

    return false;
  }

  /**
   * Mark attendance for a single tenant (SRS §6.6, §9.0, Table 23 POST /api/v1/attendance).
   */
  public static async markAttendance(
    userContext: UserAuthorizationContext,
    dto: MarkAttendanceDto
  ): Promise<SanitizedAttendance> {
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      throw new UnauthorizedAttendanceActionError('Residents cannot mark attendance.');
    }

    if (!Types.ObjectId.isValid(dto.propertyId) || !Types.ObjectId.isValid(dto.tenantId)) {
      throw new Error('Invalid Property ID or Tenant ID format.');
    }

    const propObjId = new Types.ObjectId(dto.propertyId);
    const tenantObjId = new Types.ObjectId(dto.tenantId);

    // Verify property existence and user management scope
    const property = await PropertyModel.findOne({
      _id: propObjId,
      isDeleted: { $ne: true },
    }).lean();

    if (!property) {
      throw new AttendanceNotFoundError('Property not found.');
    }

    const hasAccess = await this.canAccessProperty(userContext, propObjId);
    if (!hasAccess) {
      throw new AttendanceNotFoundError(); // Anti-enumeration 404
    }

    // Verify tenant belongs to property
    const tenant = await TenantModel.findOne({
      _id: tenantObjId,
      propertyId: propObjId,
      isDeleted: { $ne: true },
    }).lean();

    if (!tenant) {
      throw new Error('Tenant does not belong to the specified property.');
    }

    // Upsert attendance record for (propertyId, tenantId, date)
    const record = await AttendanceModel.findOneAndUpdate(
      {
        propertyId: propObjId,
        tenantId: tenantObjId,
        date: dto.date,
        isDeleted: { $ne: true },
      },
      {
        $set: {
          status: dto.status,
          remarks: dto.remarks?.trim(),
          markedBy: new Types.ObjectId(userContext.internalUserId),
          isDeleted: false,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

    return this.sanitizeAttendance(record);
  }

  /**
   * Bulk mark attendance for multiple tenants on a given date (SRS §6.6, Table 23 POST /api/v1/attendance/bulk).
   */
  public static async bulkMarkAttendance(
    userContext: UserAuthorizationContext,
    dto: BulkMarkAttendanceDto
  ): Promise<BulkAttendanceResponse> {
    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      throw new UnauthorizedAttendanceActionError('Residents cannot mark attendance.');
    }

    if (!Types.ObjectId.isValid(dto.propertyId)) {
      throw new Error('Invalid Property ID format.');
    }

    const propObjId = new Types.ObjectId(dto.propertyId);

    // Verify property scope
    const property = await PropertyModel.findOne({
      _id: propObjId,
      isDeleted: { $ne: true },
    }).lean();

    if (!property) {
      throw new AttendanceNotFoundError('Property not found.');
    }

    const hasAccess = await this.canAccessProperty(userContext, propObjId);
    if (!hasAccess) {
      throw new AttendanceNotFoundError(); // Anti-enumeration 404
    }

    const markedRecords: SanitizedAttendance[] = [];

    // Process bulk upsert operations
    for (const item of dto.records) {
      if (!Types.ObjectId.isValid(item.tenantId)) {
        continue;
      }
      const tenantObjId = new Types.ObjectId(item.tenantId);

      const record = await AttendanceModel.findOneAndUpdate(
        {
          propertyId: propObjId,
          tenantId: tenantObjId,
          date: dto.date,
          isDeleted: { $ne: true },
        },
        {
          $set: {
            status: item.status,
            remarks: item.remarks?.trim(),
            markedBy: new Types.ObjectId(userContext.internalUserId),
            isDeleted: false,
          },
        },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true,
        }
      );

      markedRecords.push(this.sanitizeAttendance(record));
    }

    return {
      date: dto.date,
      count: markedRecords.length,
      records: markedRecords,
    };
  }

  /**
   * List attendance records visible within caller's scope (SRS Table 23 GET /api/v1/attendance).
   */
  public static async listAttendance(
    userContext: UserAuthorizationContext,
    query: AttendanceQueryDto
  ): Promise<AttendanceListResponse> {
    const filter: Record<string, any> = { isDeleted: { $ne: true } };

    // Property scoping
    if (query.propertyId) {
      if (!Types.ObjectId.isValid(query.propertyId)) {
        throw new Error('Invalid Property ID format.');
      }
      const propObjId = new Types.ObjectId(query.propertyId);
      const hasAccess = await this.canAccessProperty(userContext, propObjId);
      if (!hasAccess) {
        return {
          records: [],
          pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 },
        };
      }
      filter.propertyId = propObjId;
    } else {
      if (userContext.activeRole === ROLE_KEYS.SUPER_ADMIN) {
        // all
      } else if (userContext.activeRole === ROLE_KEYS.HOSTEL_OWNER) {
        const properties = await PropertyModel.find({
          ownerId: new Types.ObjectId(userContext.internalUserId),
          isDeleted: { $ne: true },
        })
          .select('_id')
          .lean();
        filter.propertyId = { $in: properties.map((p) => p._id) };
      } else if (userContext.activeRole === ROLE_KEYS.PROPERTY_MANAGER_WARDEN) {
        const assignedProps = userContext.activeRoleAssignment?.scopeIds || [];
        filter.propertyId = { $in: assignedProps.map((p: string) => new Types.ObjectId(p)) };
      } else if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
        const myTenants = await TenantModel.find({
          userId: new Types.ObjectId(userContext.internalUserId),
          isDeleted: { $ne: true },
        })
          .select('_id')
          .lean();
        filter.tenantId = { $in: myTenants.map((t) => t._id) };
      } else {
        return {
          records: [],
          pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 },
        };
      }
    }

    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const myTenants = await TenantModel.find({
        userId: new Types.ObjectId(userContext.internalUserId),
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();
      filter.tenantId = { $in: myTenants.map((t) => t._id) };
    } else if (query.tenantId) {
      if (!Types.ObjectId.isValid(query.tenantId)) {
        throw new Error('Invalid Tenant ID format.');
      }
      filter.tenantId = new Types.ObjectId(query.tenantId);
    }

    if (query.date) {
      filter.date = query.date;
    } else if (query.startDate || query.endDate) {
      filter.date = {};
      if (query.startDate) filter.date.$gte = query.startDate;
      if (query.endDate) filter.date.$lte = query.endDate;
    }

    if (query.status) {
      filter.status = query.status;
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      AttendanceModel.find(filter)
        .populate('propertyId', 'name city')
        .populate('tenantId', 'profileSnapshot')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AttendanceModel.countDocuments(filter),
    ]);

    return {
      records: records.map(this.sanitizeAttendance),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single attendance record by ID (SRS Table 23 GET /api/v1/attendance/:id).
   */
  public static async getAttendanceById(
    userContext: UserAuthorizationContext,
    recordId: string
  ): Promise<SanitizedAttendance> {
    if (!Types.ObjectId.isValid(recordId)) {
      throw new AttendanceNotFoundError();
    }

    const record = await AttendanceModel.findOne({
      _id: new Types.ObjectId(recordId),
      isDeleted: { $ne: true },
    })
      .populate('propertyId', 'name city')
      .populate('tenantId', 'profileSnapshot')
      .lean();

    if (!record) {
      throw new AttendanceNotFoundError();
    }

    const propId = (record.propertyId as any)._id || (record.propertyId as any);
    const hasAccess = await this.canAccessProperty(userContext, propId);
    if (!hasAccess) {
      throw new AttendanceNotFoundError(); // Anti-enumeration 404
    }

    if (userContext.activeRole === ROLE_KEYS.STUDENT_TENANT) {
      const myTenant = await TenantModel.findOne({
        _id: (record.tenantId as any)._id || record.tenantId,
        userId: new Types.ObjectId(userContext.internalUserId),
      }).lean();
      if (!myTenant) {
        throw new AttendanceNotFoundError();
      }
    }

    return this.sanitizeAttendance(record);
  }
}
