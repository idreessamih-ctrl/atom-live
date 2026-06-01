import { z } from "zod";

export interface ProjectData {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  status: "active" | "archived" | "completed";
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export const ProjectSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().default(""),
  status: z.enum(["active", "archived", "completed"]).default("active"),
  ownerId: z.string().uuid(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export class Project {
  public readonly id: string;
  public readonly tenantId: string;
  public readonly name: string;
  public readonly description: string;
  public readonly status: "active" | "archived" | "completed";
  public readonly ownerId: string;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(data: ProjectData) {
    const validated = ProjectSchema.parse(data);
    this.id = validated.id;
    this.tenantId = validated.tenantId;
    this.name = validated.name;
    this.description = validated.description;
    this.status = validated.status;
    this.ownerId = validated.ownerId;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      tenantId: this.tenantId,
      name: this.name,
      description: this.description,
      status: this.status,
      ownerId: this.ownerId,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}