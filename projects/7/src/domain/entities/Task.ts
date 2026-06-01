import { z } from 'zod';

export const TaskSchema = z.object({
  taskId: z.string().uuid().optional(),
  projectId: z.string().uuid('Project ID must be a valid UUID'),
  assigneeId: z.string().uuid().nullable().optional(),
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().nullable().optional(),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  dueDate: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type TaskType = z.infer<typeof TaskSchema>;

export class Task {
  public taskId?: string;
  public projectId: string;
  public assigneeId: string | null;
  public title: string;
  public description: string | null;
  public status: 'todo' | 'in_progress' | 'done' | 'cancelled';
  public priority: 'low' | 'medium' | 'high' | 'critical';
  public dueDate: string | null;
  public createdAt?: string;
  public updatedAt?: string;
  public deletedAt?: string | null;

  constructor(data: TaskType) {
    const validated = TaskSchema.parse(data);
    this.taskId = validated.taskId;
    this.projectId = validated.projectId;
    this.assigneeId = validated.assigneeId ?? null;
    this.title = validated.title;
    this.description = validated.description ?? null;
    this.status = validated.status;
    this.priority = validated.priority;
    this.dueDate = validated.dueDate ?? null;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      taskId: this.taskId,
      projectId: this.projectId,
      assigneeId: this.assigneeId,
      title: this.title,
      description: this.description,
      status: this.status,
      priority: this.priority,
      dueDate: this.dueDate,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}