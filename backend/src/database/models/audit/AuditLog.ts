import mongoose, { Schema, Document, Types, Model } from 'mongoose';

export interface IAuditLog {
  _id: Types.ObjectId;
  actorId: Types.ObjectId;
  activeRole: string;
  action: string;
  entityType: string;
  entityId: string;
  scope?: string;
  reason?: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  occurredAt: Date;
  createdAt: Date;
}

export interface IAuditLogDocument extends Omit<IAuditLog, '_id'>, Document {}

const AuditLogSchema = new Schema<IAuditLogDocument>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    activeRole: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    entityId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    scope: {
      type: String,
      trim: true,
      index: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    before: {
      type: Schema.Types.Mixed,
    },
    after: {
      type: Schema.Types.Mixed,
    },
    ip: {
      type: String,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
    requestId: {
      type: String,
      trim: true,
    },
    occurredAt: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // append-only: no updatedAt
    collection: 'auditLogs',
  }
);

// SRS index requirements:
// auditLogs entityType + entityId + occurredAt and actorId + occurredAt indexed.
AuditLogSchema.index({ entityType: 1, entityId: 1, occurredAt: -1 });
AuditLogSchema.index({ actorId: 1, occurredAt: -1 });
AuditLogSchema.index({ scope: 1, occurredAt: -1 });
AuditLogSchema.index({ action: 1, occurredAt: -1 });

export const AuditLogModel: Model<IAuditLogDocument> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLogDocument>('AuditLog', AuditLogSchema);
