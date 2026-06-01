import { eq, desc } from "drizzle-orm";
import { db } from "../../config/database";
import { auditLogs } from "../../schema";
import { AuditLog, AuditLogData } from "../entities/AuditLog";

export class AuditLogRepository {
  async findAll(): Promise<AuditLog[]> {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.timestamp)).all();
    return rows.map((row) => {
      return new AuditLog({
        id: row.id,
        entityType: row.entityType,
        entityId: row.entityId,
        action: row.action,
        changes: row.changes,
        performedBy: row.performedBy,
        timestamp: row.timestamp,
        createdAt: row.createdAt,
      });
    });
  }

  async findById(id: string): Promise<AuditLog | null> {
    const rows = await db.select().from(auditLogs).where(eq(auditLogs.id, id)).all();
    if (rows.length === 0) return null;
    const row = rows[0];
    return new AuditLog({
      id: row.id,
      entityType: row.entityType,
      entityId: row.entityId,
      action: row.action,
      changes: row.changes,
      performedBy: row.performedBy,
      timestamp: row.timestamp,
      createdAt: row.createdAt,
    });
  }

  async findByEntity(entityType: string, entityId: string): Promise<AuditLog[]> {
    const rows = await db.select()
      .from(auditLogs)
      .where(eq(auditLogs.entityType, entityType))
      .all();
    return rows
      .filter(row => row.entityId === entityId)
      .map((row) => {
        return new AuditLog({
          id: row.id,
          entityType: row.entityType,
          entityId: row.entityId,
          action: row.action,
          changes: row.changes,
          performedBy: row.performedBy,
          timestamp: row.timestamp,
          createdAt: row.createdAt,
        });
      });
  }

  async findByPerformer(performedBy: string): Promise<AuditLog[]> {
    const rows = await db.select()
      .from(auditLogs)
      .where(eq(auditLogs.performedBy, performedBy))
      .orderBy(desc(auditLogs.timestamp))
      .all();
    return rows.map((row) => {
      return new AuditLog({
        id: row.id,
        entityType: row.entityType,
        entityId: row.entityId,
        action: row.action,
        changes: row.changes,
        performedBy: row.performedBy,
        timestamp: row.timestamp,
        createdAt: row.createdAt,
      });
    });
  }

  async create(data: Omit<AuditLogData, "createdAt">): Promise<AuditLog> {
    const auditLog = AuditLog.create(data);
    await db.insert(auditLogs).values({
      id: auditLog.id,
      entityType: auditLog.entityType,
      entityId: auditLog.entityId,
      action: auditLog.action,
      changes: auditLog.changes,
      performedBy: auditLog.performedBy,
      timestamp: auditLog.timestamp,
      createdAt: auditLog.createdAt,
    }).run();
    return auditLog;
  }
}