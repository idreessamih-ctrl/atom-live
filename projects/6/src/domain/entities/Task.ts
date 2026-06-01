import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export const TaskStatus = {
  TODO: "todo",
  IN_PROGRESS: "in_progress",
  DONE: "done",
  BLOCKED: "blocked",
} as const;

export type TaskStatusType = (typeof TaskStatus)[keyof typeof TaskStatus];

export const TaskPriority = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  CRITICAL: "critical",
} as const;

export type TaskPriorityType = (typeof TaskPriority)[keyof typeof TaskPriority];

export const TaskSchema = z.object({
  taskId: z.string().uuid(),
  projectId: z.string().uuid(),
  parentTaskId: z.string().uuid().nullable(),
  assigneeId: z.string().uuid().nullable(),
  title: z.string().min(1).max(200),
  description: z.string().nullable(),
  status: z.enum(["todo", "in_progress", "done", "blocked"]).default("todo"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  dueDate: z.string().datetime().nullable(),
  position: z.number().int().default(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
});

export const CreateTaskSchema = z.object({
  projectId: z.string().uuid(),
  parentTaskId: z.string().uuid().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional().default("medium"),
  dueDate: z.string().datetime().nullable().optional(),
});

export const UpdateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(["todo", "in_progress", "done", "blocked"]).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  position: z.number().int().optional(),
});

export class Task {
  public readonly taskId: string;
  public projectId: string;
  public parentTaskId: string | null;
  public assigneeId: string | null;
  public title: string;
  public description: string | null;
  public status: TaskStatusType;
  public priority: TaskPriorityType;
  public dueDate: Date | null;
  public position: number;
  public createdAt: Date;
  public updatedAt: Date;
  public deletedAt: Date | null;

  constructor(data: {
    taskId?: string;
    projectId: string;
    parentTaskId?: string | null;
    assigneeId?: string | null;
    title: string;
    description?: string | null;
    status?: TaskStatusType;
    priority?: TaskPriorityType;
    dueDate?: Date | null;
    position?: number;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date | null;
  }) {
    this.taskId = data.taskId || uuidv4();
    this.projectId = data.projectId;
    this.parentTaskId = data.parentTaskId || null;
    this.assigneeId = data.assigneeId || null;
    this.title = data.title;
    this.description = data.description || null;
    this.status = data.status || TaskStatus.TODO;
    this.priority = data.priority || TaskPriority.MEDIUM;
    this.dueDate = data.dueDate || null;
    this.position = data.position || 0;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.deletedAt = data.deletedAt || null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      taskId: this.taskId,
      projectId: this.projectId,
      parentTaskId: this.parentTaskId,
      assigneeId: this.assigneeId,
      title: this.title,
      description: this.description,
      status: this.status,
      priority: this.priority,
      dueDate: this.dueDate?.toISOString() || null,
      position: this.position,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      deletedAt: this.deletedAt?.toISOString() || null,
    };
  }

  public isBlocked(): boolean {
    return this.status === TaskStatus.BLOCKED;
  }

  public isComplete(): boolean {
    return this.status === TaskStatus.DONE;
  }

  public canTransitionTo(newStatus: TaskStatusType): boolean {
    const validTransitions: Record<TaskStatusType, TaskStatusType[]> = {
      [TaskStatus.TODO]: [TaskStatus.IN_PROGRESS, TaskStatus.BLOCKED],
      [TaskStatus.IN_PROGRESS]: [TaskStatus.DONE, TaskStatus.BLOCKED, TaskStatus.TODO],
      [TaskStatus.DONE]: [TaskStatus.TODO],
      [TaskStatus.BLOCKED]: [TaskStatus.TODO, TaskStatus.IN_PROGRESS],
    };
    return validTransitions[this.status]?.includes(newStatus) || false;
  }
}