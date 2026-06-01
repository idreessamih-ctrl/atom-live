export interface AuditLogData {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  changes: string;
  performedBy: string;
  timestamp: string;
  createdAt: string;
}

export class AuditLog {
  public readonly id: string;
  public readonly entityType: string;
  public readonly entityId: string;
  public readonly action: string;
  public readonly changes: string;
  public readonly performedBy: string;
  public readonly timestamp: string;
  public readonly createdAt: string;

  constructor(data: AuditLogData) {
    this.id = data.id;
    this.entityType = data.entityType;
    this.entityId = data.entityId;
    this.action = data.action;
    this.changes = data.changes;
    this.performedBy = data.performedBy;
    this.timestamp = data.timestamp;
    this.createdAt = data.createdAt;
  }

  static create(data: Omit<AuditLogData, "createdAt">): AuditLog {
    const now = new Date().toISOString();
    return new AuditLog({
      ...data,
      timestamp: data.timestamp || now,
      createdAt: now,
    });
  }

  toJSON(): AuditLogData {
    return {
      id: this.id,
      entityType: this.entityType,
      entityId: this.entityId,
      action: this.action,
      changes: this.changes,
      performedBy: this.performedBy,
      timestamp: this.timestamp,
      createdAt: this.createdAt,
    };
  }
}