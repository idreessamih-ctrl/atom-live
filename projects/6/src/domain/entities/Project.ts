import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export const ProjectStatus = {
  ACTIVE: "active",
  ARCHIVED: "archived",
  COMPLETED: "completed",
} as const;

export type ProjectStatusType = (typeof ProjectStatus)[keyof typeof ProjectStatus];

export const ProjectSchema = z.object({
  projectId: z.string().uuid(),
  ownerId: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().nullable(),
  status: z.enum(["active", "archived", "completed"]).default("active"),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
});

export const CreateProjectSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  status: z.enum(["active", "archived", "completed"]).optional().default("active"),
});

export const UpdateProjectSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(["active", "archived", "completed"]).optional(),
});

export class Project {
  public readonly projectId: string;
  public ownerId: string;
  public title: string;
  public description: string | null;
  public status: ProjectStatusType;
  public createdAt: Date;
  public updatedAt: Date;
  public deletedAt: Date | null;

  constructor(data: {
    projectId?: string;
    ownerId: string;
    title: string;
    description?: string | null;
    status?: ProjectStatusType;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date | null;
  }) {
    this.projectId = data.projectId || uuidv4();
    this.ownerId = data.ownerId;
    this.title = data.title;
    this.description = data.description || null;
    this.status = data.status || ProjectStatus.ACTIVE;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.deletedAt = data.deletedAt || null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      projectId: this.projectId,
      ownerId: this.ownerId,
      title: this.title,
      description: this.description,
      status: this.status,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      deletedAt: this.deletedAt?.toISOString() || null,
    };
  }

  public isActive(): boolean {
    return this.status === ProjectStatus.ACTIVE;
  }

  public canBeModified(): boolean {
    return this.status !== ProjectStatus.ARCHIVED;
  }
}