import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export const UserRole = {
  ADMIN: "admin",
  MANAGER: "manager",
  MEMBER: "member",
  VIEWER: "viewer",
} as const;

export type UserRoleType = (typeof UserRole)[keyof typeof UserRole];

export const UserSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  passwordHash: z.string(),
  displayName: z.string().min(1).max(100),
  role: z.enum(["admin", "manager", "member", "viewer"]).default("member"),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
});

export const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
  displayName: z.string().min(1).max(100),
  role: z.enum(["admin", "manager", "member", "viewer"]).optional().default("member"),
});

export const UpdateUserSchema = z.object({
  email: z.string().email().optional(),
  displayName: z.string().min(1).max(100).optional(),
  role: z.enum(["admin", "manager", "member", "viewer"]).optional(),
});

export class User {
  public readonly userId: string;
  public email: string;
  public passwordHash: string;
  public displayName: string;
  public role: UserRoleType;
  public createdAt: Date;
  public updatedAt: Date;
  public deletedAt: Date | null;

  constructor(data: {
    userId?: string;
    email: string;
    passwordHash: string;
    displayName: string;
    role?: UserRoleType;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date | null;
  }) {
    this.userId = data.userId || uuidv4();
    this.email = data.email;
    this.passwordHash = data.passwordHash;
    this.displayName = data.displayName;
    this.role = data.role || UserRole.MEMBER;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.deletedAt = data.deletedAt || null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      userId: this.userId,
      email: this.email,
      displayName: this.displayName,
      role: this.role,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      deletedAt: this.deletedAt?.toISOString() || null,
    };
  }

  public isAdmin(): boolean {
    return this.role === UserRole.ADMIN;
  }

  public isManager(): boolean {
    return this.role === UserRole.MANAGER || this.isAdmin();
  }

  public canManageProject(): boolean {
    return this.isManager();
  }
}