import { v4 as uuidv4 } from 'uuid';

export interface IBaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
  isDeleted: boolean;
  deletedAt: Date | null;
  deletedBy: string | null;
}

export abstract class BaseEntity implements IBaseEntity {
  public readonly id: string;
  public createdAt: Date;
  public updatedAt: Date;
  public createdBy: string;
  public updatedBy: string;
  public isDeleted: boolean;
  public deletedAt: Date | null;
  public deletedBy: string | null;

  constructor(createdBy: string, id?: string) {
    this.id = id || uuidv4();
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.createdBy = createdBy;
    this.updatedBy = createdBy;
    this.isDeleted = false;
    this.deletedAt = null;
    this.deletedBy = null;
  }

  public markAsUpdated(userId: string): void {
    this.updatedAt = new Date();
    this.updatedBy = userId;
  }

  public softDelete(userId: string): void {
    this.isDeleted = true;
    this.deletedAt = new Date();
    this.deletedBy = userId;
    this.markAsUpdated(userId);
  }

  public restore(): void {
    this.isDeleted = false;
    this.deletedAt = null;
    this.deletedBy = null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      createdBy: this.createdBy,
      updatedBy: this.updatedBy,
      isDeleted: this.isDeleted,
      deletedAt: this.deletedAt?.toISOString() || null,
      deletedBy: this.deletedBy
    };
  }
}