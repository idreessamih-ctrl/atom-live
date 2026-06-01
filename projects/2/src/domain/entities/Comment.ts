import { z } from "zod";

export interface CommentData {
  id: string;
  taskId: string;
  userId: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export const CommentSchema = z.object({
  id: z.string().uuid(),
  taskId: z.string().uuid(),
  userId: z.string().uuid(),
  content: z.string().min(1).max(10000),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export class Comment {
  public readonly id: string;
  public readonly taskId: string;
  public readonly userId: string;
  public readonly content: string;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(data: CommentData) {
    const validated = CommentSchema.parse(data);
    this.id = validated.id;
    this.taskId = validated.taskId;
    this.userId = validated.userId;
    this.content = validated.content;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      taskId: this.taskId,
      userId: this.userId,
      content: this.content,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}