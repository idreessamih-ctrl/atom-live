import { Response, NextFunction } from "express";
import { AuthRequest } from './auth';
import { query } from '../config/database';
import { v4 as uuidv4 } from "uuid";

export function auditLog(action: string, entityType: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const originalJson = res.json.bind(res);
    
    res.json = function (body: Record<string, unknown>): Response {
      if (req.user && res.statusCode < 400) {
        const auditLogId = uuidv4();
        const entityId = req.params.id || body?.data?.id || null;
        
        query(
          `INSERT INTO audit_logs (audit_log_id, company_id, user_id, action, entity_type, entity_id, 
            old_values, new_values, ip_address, user_agent)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            auditLogId,
            req.user.companyId,
            req.user.userId,
            action,
            entityType,
            entityId,
            JSON.stringify(req.body),
            JSON.stringify(body?.data || body),
            req.ip,
            req.headers["user-agent"],
          ]
        ).catch((err: Error) => {
          console.error("Failed to create audit log:", err);
        });
      }
      
      return originalJson(body);
    };
    
    next();
  };
}