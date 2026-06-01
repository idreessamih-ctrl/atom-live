import { z } from 'zod';

export const UserSchema = z.object({
  userId: z.string().uuid().optional(),
  email: z.string().email('Invalid email format'),
  passwordHash: z.string().min(60, 'Password hash must be valid'),
  displayName: z.string().min(1, 'Display name is required').max(100),
  role: z.enum(['admin', 'project_manager', 'developer', 'viewer']).default('developer'),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type UserType = z.infer<typeof UserSchema>;

export class User {
  public userId?: string;
  public email: string;
  public passwordHash: string;
  public displayName: string;
  public role: 'admin' | 'project_manager' | 'developer' | 'viewer';
  public createdAt?: string;
  public updatedAt?: string;
  public deletedAt?: string | null;

  constructor(data: UserType) {
    const validated = UserSchema.parse(data);
    this.userId = validated.userId;
    this.email = validated.email;
    this.passwordHash = validated.passwordHash;
    this.displayName = validated.displayName;
    this.role = validated.role;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      userId: this.userId,
      email: this.email,
      displayName: this.displayName,
      role: this.role,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}