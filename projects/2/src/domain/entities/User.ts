import { z } from "zod";

export interface UserData {
  id: string;
  tenantId: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: "admin" | "org_admin" | "member";
  isActive: boolean;
  dateOfBirth?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: z.string().email(),
  passwordHash: z.string().min(60).max(255),
  firstName: z.string().max(100).default(""),
  lastName: z.string().max(100).default(""),
  role: z.enum(["admin", "org_admin", "member"]).default("member"),
  isActive: z.boolean().default(true),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export class User {
  public readonly id: string;
  public readonly tenantId: string;
  public readonly email: string;
  public readonly passwordHash: string;
  public readonly firstName: string;
  public readonly lastName: string;
  public readonly role: "admin" | "org_admin" | "member";
  public readonly isActive: boolean;
  public readonly dateOfBirth?: string;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(data: UserData) {
    const validated = UserSchema.parse(data);
    this.id = validated.id;
    this.tenantId = validated.tenantId;
    this.email = validated.email;
    this.passwordHash = validated.passwordHash;
    this.firstName = validated.firstName;
    this.lastName = validated.lastName;
    this.role = validated.role;
    this.isActive = validated.isActive;
    this.dateOfBirth = validated.dateOfBirth;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      tenantId: this.tenantId,
      email: this.email,
      firstName: this.firstName,
      lastName: this.lastName,
      role: this.role,
      isActive: this.isActive,
      dateOfBirth: this.dateOfBirth,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }

  public get fullName(): string {
    return `${this.firstName} ${this.lastName}`.trim() || this.email;
  }
}