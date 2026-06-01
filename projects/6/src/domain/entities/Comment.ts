import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export const CommentSchema = z.object({
  commentId: z.string().uuid(),
  taskId: z.string().uuid(),
  authorId: z.string().uuid(),
  content: z.string().min(1).max(5000),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
});

export const CreateCommentSchema = z.object({
  taskId: z.string().uuid(),
  content: z.string().min(1).max(5000),
});

export const UpdateCommentSchema = z.object({
  content: z.string().min(1).max(5000),
});

export class Comment {
  public readonly commentId: string;
  public taskId: string;
  public authorId: string;
  public content: string;
  public createdAt: Date;
  public updatedAt: Date;
  public deletedAt: Date | null;

  constructor(data: {
    commentId?: string;
    taskId: string;
    authorId: string;
    content: string;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date | null;
  }) {
    this.commentId = data.commentId || uuidv4();
    this.taskId = data.taskId;
    this.authorId = data.authorId;
    this.content = data.content;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.deletedAt = data.deletedAt || null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      commentId: this.commentId,
      taskId: this.taskId,
      authorId: this.authorId,
      content: this.content,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      deletedAt: this.deletedAt?.toISOString() || null,
    };
  }

  public isEdited(): boolean {
    return this.updatedAt.getTime() > this.createdAt.getTime() + 1000;
  }
}