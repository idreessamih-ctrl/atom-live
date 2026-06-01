export interface UserData {
  id: string;
  tenantId: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export class User {
  public id: string;
  public tenantId: string;
  public email: string;
  public passwordHash: string;
  public firstName: string;
  public lastName: string;
  public avatarUrl: string | null;
  public isActive: boolean;
  public lastLoginAt: string | null;
  public createdAt: string;
  public updatedAt: string;

  constructor(data: UserData) {
    this.id = data.id;
    this.tenantId = data.tenantId;
    this.email = data.email;
    this.passwordHash = data.passwordHash;
    this.firstName = data.firstName;
    this.lastName = data.lastName;
    this.avatarUrl = data.avatarUrl;
    this.isActive = data.isActive;
    this.lastLoginAt = data.lastLoginAt;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      tenantId: this.tenantId,
      email: this.email,
      firstName: this.firstName,
      lastName: this.lastName,
      avatarUrl: this.avatarUrl,
      isActive: this.isActive,
      lastLoginAt: this.lastLoginAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}