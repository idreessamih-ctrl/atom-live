import { Hono } from "hono";
import { AuditLogRepository } from "../domain/repositories/AuditLogRepository";
import { authMiddleware } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { createRateLimiter } from "../middleware/rateLimiter";

const router = new Hono();
const auditLogRepo = new AuditLogRepository();
const rateLimiter = createRateLimiter(60000, 100);

router.get("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const auditLogs = await auditLogRepo.findAll();
    return c.json({ data: auditLogs.map((log) => log.toJSON()) });
  } catch (error) {
    throw new AppError("Failed to fetch audit logs", 500);
  }
});

router.get("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Audit log ID is required", 400);

    const auditLog = await auditLogRepo.findById(id);
    if (!auditLog) throw new AppError("Audit log not found", 404);

    return c.json({ data: auditLog.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch audit log", 500);
  }
});

router.get("/entity/:entityType/:entityId", authMiddleware, rateLimiter, async (c) => {
  try {
    const entityType: string = c.req.param("entityType") || "";
    const entityId: string = c.req.param("entityId") || "";

    if (!entityType || !entityId) {
      throw new AppError("Entity type and ID are required", 400);
    }

    const auditLogs = await auditLogRepo.findByEntity(entityType, entityId);
    return c.json({ data: auditLogs.map((log) => log.toJSON()) });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch audit logs by entity", 500);
  }
});

router.get("/performer/:userId", authMiddleware, rateLimiter, async (c) => {
  try {
    const userId: string = c.req.param("userId") || "";
    if (!userId) throw new AppError("User ID is required", 400);

    const auditLogs = await auditLogRepo.findByPerformer(userId);
    return c.json({ data: auditLogs.map((log) => log.toJSON()) });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch audit logs by performer", 500);
  }
});

export default router;