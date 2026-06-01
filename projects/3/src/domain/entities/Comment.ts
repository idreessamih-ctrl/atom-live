export interface CommentData {
  id: string;
  taskId: string;
  tenantId: string;
  authorId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export class Comment {
  public id: string;
  public taskId: string;
  public tenantId: string;
  public authorId: string;
  public content: string;
  public createdAt: string;
  public updatedAt: string;

  constructor(data: CommentData) {
    this.id = data.id;
    this.taskId = data.taskId;
    this.tenantId = data.tenantId;
    this.authorId = data.authorId;
    this.content = data.content;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      taskId: this.taskId,
      tenantId: this.tenantId,
      authorId: this.authorId,
      content: this.content,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}