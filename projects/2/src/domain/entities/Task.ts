import { z } from "zod";

export interface TaskData {
  id: string;
  projectId: string;
  tenantId: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "review" | "done";
  priority: "low" | "medium" | "high" | "critical";
  assigneeId?: string;
  createdBy: string;
  dueDate?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const TaskSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  tenantId: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().default(""),
  status: z.enum(["todo", "in_progress", "review", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  assigneeId: z.string().uuid().optional(),
  createdBy: z.string().uuid(),
  dueDate: z.string().datetime().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export class Task {
  public readonly id: string;
  public readonly projectId: string;
  public readonly tenantId: string;
  public readonly title: string;
  public readonly description: string;
  public readonly status: "todo" | "in_progress" | "review" | "done";
  public readonly priority: "low" | "medium" | "high" | "critical";
  public readonly assigneeId?: string;
  public readonly createdBy: string;
  public readonly dueDate?: string;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(data: TaskData) {
    const validated = TaskSchema.parse(data);
    this.id = validated.id;
    this.projectId = validated.projectId;
    this.tenantId = validated.tenantId;
    this.title = validated.title;
    this.description = validated.description;
    this.status = validated.status;
    this.priority = validated.priority;
    this.assigneeId = validated.assigneeId;
    this.createdBy = validated.createdBy;
    this.dueDate = validated.dueDate;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      projectId: this.projectId,
      tenantId: this.tenantId,
      title: this.title,
      description: this.description,
      status: this.status,
      priority: this.priority,
      assigneeId: this.assigneeId,
      createdBy: this.createdBy,
      dueDate: this.dueDate,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}