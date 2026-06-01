import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { userRepository } from '../domain/repositories/UserRepository';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    companyId: string;
    email: string;
    username: string;
    roleId: string | null;
    permissions: string[];
  };
}

interface JwtPayload {
  userId: string;
  companyId: string;
  email: string;
  username: string;
  roleId: string | null;
  permissions: string[];
  iat?: number;
  exp?: number;
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required. Please provide a valid Bearer token.",
        },
      });
      return;
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: "INVALID_TOKEN",
          message: "Token is missing from the Authorization header.",
        },
      });
      return;
    }

    const jwtSecret = process.env.JWT_SECRET || "nexus-erp-jwt-secret-key-2024";
    const decoded = jwt.verify(token, jwtSecret) as JwtPayload;

    const user = await userRepository.findById(decoded.userId);
    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: "USER_NOT_FOUND",
          message: "User associated with this token no longer exists.",
        },
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        error: {
          code: "ACCOUNT_DISABLED",
          message: "Your account has been disabled. Please contact your administrator.",
        },
      });
      return;
    }

    if (user.isLocked) {
      res.status(403).json({
        success: false,
        error: {
          code: "ACCOUNT_LOCKED",
          message: "Your account has been locked due to multiple failed login attempts.",
        },
      });
      return;
    }

    req.user = {
      userId: decoded.userId,
      companyId: decoded.companyId,
      email: decoded.email,
      username: decoded.username,
      roleId: decoded.roleId,
      permissions: decoded.permissions,
    };

    next();
  } catch (error: unknown) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        error: {
          code: "TOKEN_EXPIRED",
          message: "Your session has expired. Please log in again.",
        },
      });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: {
          code: "INVALID_TOKEN",
          message: "The provided token is invalid or malformed.",
        },
      });
      return;
    }
    next(error);
  }
}

export function authorize(...allowedPermissions: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        });
        return;
      }

      if (allowedPermissions.length === 0) {
        next();
        return;
      }

      const hasPermission = allowedPermissions.some((permission) =>
        req.user!.permissions.includes(permission)
      );

      if (!hasPermission) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "You do not have the required permissions to perform this action.",
            requiredPermissions: allowedPermissions,
          },
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}