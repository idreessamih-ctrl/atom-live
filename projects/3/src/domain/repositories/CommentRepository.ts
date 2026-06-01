```typescript
import pool from "../../config/database";
import { Comment } from "../entities/Comment";
import { v4 as uuidv4 } from "uuid";

export class CommentRepository {
  async findById(id: string): Promise<Comment | null> {
    const result = await pool.query("SELECT * FROM comments WHERE id = $1", [id]);
    if (result.rows.length === 0) return null;
    return new Comment(result.rows[0]);
  }

  async findByTask(taskId: string): Promise<Comment[]> {
    const result = await pool.query(
      "SELECT * FROM comments WHERE task_id = $1 ORDER BY created_at ASC",
      [taskId]
    );
    return result.rows.map((row) => new Comment(row));
  }

  async create(data: {
    taskId: string;
    tenantId: string;
    authorId: string;
    content: string;
  }): Promise<Comment> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const result = await pool.query(
      `INSERT INTO comments (id, task_id, tenant_id, author_id, content, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6)
       RETURNING *`,
      [id, data.taskId, data.tenantId, data.authorId, data.content, now]
    );
    return new Comment(result.rows[0]);
  }

  async update(id: string, data: { content: string }): Promise<Comment | null> {
    const now = new Date().toISOString();
    const result = await pool.query(
      `UPDATE comments SET content = $1, updated_at = $2 WHERE id = $3 RETURNING *`,
      [data.content, now, id]
    );
    if (result.rows.length === 0) return null;
    return new Comment(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM comments WHERE id = $1", [id]);
    return result.rowCount !== null && result.rowCount > 0;
  }
}

export const commentRepository = new CommentRepository();
```