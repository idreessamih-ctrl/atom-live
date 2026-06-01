import { z } from 'zod';

export const CommentSchema = z.object({
  commentId: z.string().uuid().optional(),
  taskId: z.string().uuid('Task ID must be a valid UUID'),
  authorId: z.string().uuid('Author ID must be a valid UUID'),
  content: z.string().min(1, 'Comment content is required').max(5000),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type CommentType = z.infer<typeof CommentSchema>;

export class Comment {
  public commentId?: string;
  public taskId: string;
  public authorId: string;
  public content: string;
  public createdAt?: string;
  public updatedAt?: string;
  public deletedAt?: string | null;

  constructor(data: CommentType) {
    const validated = CommentSchema.parse(data);
    this.commentId = validated.commentId;
    this.taskId = validated.taskId;
    this.authorId = validated.authorId;
    this.content = validated.content;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      commentId: this.commentId,
      taskId: this.taskId,
      authorId: this.authorId,
      content: this.content,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}