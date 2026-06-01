import { z } from "zod";

export const UserSchema = z.object({
  userId: z.string().uuid().optional(),
  employeeId: z.string().uuid().nullable().optional(),
  companyId: z.string().uuid(),
  username: z.string().min(3).max(100),
  email: z.string().email().max(255),
  passwordHash: z.string(),
  roleId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().default(true),
  isLocked: z.boolean().default(false),
  failedLoginAttempts: z.number().int().min(0).default(0),
  lastLoginAt: z.string().datetime().nullable().optional(),
  passwordChangedAt: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type UserType = z.infer<typeof UserSchema>;

export class User {
  public readonly userId?: string;
  public readonly employeeId: string | null;
  public readonly companyId: string;
  public readonly username: string;
  public readonly email: string;
  public readonly passwordHash: string;
  public readonly roleId: string | null;
  public readonly isActive: boolean;
  public readonly isLocked: boolean;
  public readonly failedLoginAttempts: number;
  public readonly lastLoginAt: string | null;
  public readonly passwordChangedAt: string | null;
  public readonly createdAt: string;
  public readonly updatedAt: string;
  public readonly deletedAt: string | null;

  constructor(data: UserType) {
    const validated = UserSchema.parse(data);
    this.userId = validated.userId;
    this.employeeId = validated.employeeId ?? null;
    this.companyId = validated.companyId;
    this.username = validated.username;
    this.email = validated.email;
    this.passwordHash = validated.passwordHash;
    this.roleId = validated.roleId ?? null;
    this.isActive = validated.isActive;
    this.isLocked = validated.isLocked;
    this.failedLoginAttempts = validated.failedLoginAttempts;
    this.lastLoginAt = validated.lastLoginAt ?? null;
    this.passwordChangedAt = validated.passwordChangedAt ?? null;
    this.createdAt = validated.createdAt ?? new Date().toISOString();
    this.updatedAt = validated.updatedAt ?? new Date().toISOString();
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      userId: this.userId,
      employeeId: this.employeeId,
      companyId: this.companyId,
      username: this.username,
      email: this.email,
      roleId: this.roleId,
      isActive: this.isActive,
      isLocked: this.isLocked,
      failedLoginAttempts: this.failedLoginAttempts,
      lastLoginAt: this.lastLoginAt,
      passwordChangedAt: this.passwordChangedAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}