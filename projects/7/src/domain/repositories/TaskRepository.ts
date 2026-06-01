import pool from '../../config/database';
import { Task, TaskSchema } from '../entities/Task';
import { Comment } from '../entities/Comment';
import { AppError } from '../../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

export class TaskRepository {
  public async create(task: Task): Promise<Task> {
    const taskId = task.taskId || uuidv4();
    const now = new Date().toISOString();

    const query = `
      INSERT INTO tasks (task_id, project_id, assignee_id, title, description, status, priority, due_date, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const values = [
      taskId,
      task.projectId,
      task.assigneeId,
      task.title,
      task.description,
      task.status,
      task.priority,
      task.dueDate,
      now,
      now,
    ];

    try {
      const result = await pool.query(query, values);
      const row = result.rows[0];
      return new Task({
        taskId: row.task_id,
        projectId: row.project_id,
        assigneeId: row.assignee_id,
        title: row.title,
        description: row.description,
        status: row.status,
        priority: row.priority,
        dueDate: row.due_date,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    } catch (error: unknown) {
      if (error instanceof Error && (error as Record<string, unknown>).code === '23503') {
        throw new AppError(400, 'Referenced project or user does not exist');
      }
      throw error;
    }
  }

  public async findById(taskId: string): Promise<Task | null> {
    const query = 'SELECT * FROM tasks WHERE task_id = $1 AND deleted_at IS NULL';
    const values = [taskId];

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return new Task({
      taskId: row.task_id,
      projectId: row.project_id,
      assigneeId: row.assignee_id,
      title: row.title,
      description: row.description,
      status: row.status,
      priority: row.priority,
      dueDate: row.due_date,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async findByProjectId(projectId: string): Promise<Task[]> {
    const query = 'SELECT * FROM tasks WHERE project_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC';
    const values = [projectId];

    const result = await pool.query(query, values);

    return result.rows.map((row: Record<string, unknown>) => new Task({
      taskId: row.task_id as string,
      projectId: row.project_id as string,
      assigneeId: row.assignee_id as string | null,
      title: row.title as string,
      description: row.description as string | null,
      status: row.status as 'todo' | 'in_progress' | 'done' | 'cancelled',
      priority: row.priority as 'low' | 'medium' | 'high' | 'critical',
      dueDate: row.due_date as string | null,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  }

  public async findByAssigneeId(assigneeId: string): Promise<Task[]> {
    const query = 'SELECT * FROM tasks WHERE assignee_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC';
    const values = [assigneeId];

    const result = await pool.query(query, values);

    return result.rows.map((row: Record<string, unknown>) => new Task({
      taskId: row.task_id as string,
      projectId: row.project_id as string,
      assigneeId: row.assignee_id as string | null,
      title: row.title as string,
      description: row.description as string | null,
      status: row.status as 'todo' | 'in_progress' | 'done' | 'cancelled',
      priority: row.priority as 'low' | 'medium' | 'high' | 'critical',
      dueDate: row.due_date as string | null,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  }

  public async update(taskId: string, updates: Partial<Task>): Promise<Task> {
    const existing = await this.findById(taskId);
    if (!existing) {
      throw new AppError(404, 'Task not found');
    }

    const now = new Date().toISOString();
    const title = updates.title ?? existing.title;
    const description = updates.description !== undefined ? updates.description : existing.description;
    const status = updates.status ?? existing.status;
    const priority = updates.priority ?? existing.priority;
    const assigneeId = updates.assigneeId !== undefined ? updates.assigneeId : existing.assigneeId;
    const dueDate = updates.dueDate !== undefined ? updates.dueDate : existing.dueDate;

    const query = `
      UPDATE tasks
      SET title = $1, description = $2, status = $3, priority = $4, assignee_id = $5, due_date = $6, updated_at = $7
      WHERE task_id = $8 AND deleted_at IS NULL
      RETURNING *
    `;

    const values = [title, description, status, priority, assigneeId, dueDate, now, taskId];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new AppError(404, 'Task not found');
    }

    const row = result.rows[0];
    return new Task({
      taskId: row.task_id,
      projectId: row.project_id,
      assigneeId: row.assignee_id,
      title: row.title,
      description: row.description,
      status: row.status,
      priority: row.priority,
      dueDate: row.due_date,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async softDelete(taskId: string): Promise<void> {
    const now = new Date().toISOString();
    const query = 'UPDATE tasks SET deleted_at = $1 WHERE task_id = $2 AND deleted_at IS NULL';
    const values = [now, taskId];

    const result = await pool.query(query, values);
    if (result.rowCount === 0) {
      throw new AppError(404, 'Task not found');
    }
  }

  public async addComment(comment: Comment): Promise<Comment> {
    const commentId = comment.commentId || uuidv4();
    const now = new Date().toISOString();

    const query = `
      INSERT INTO comments (comment_id, task_id, author_id, content, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [commentId, comment.taskId, comment.authorId, comment.content, now, now];

    try {
      const result = await pool.query(query, values);
      const row = result.rows[0];
      return new Comment({
        commentId: row.comment_id,
        taskId: row.task_id,
        authorId: row.author_id,
        content: row.content,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    } catch (error: unknown) {
      if (error instanceof Error && (error as Record<string, unknown>).code === '23503') {
        throw new AppError(400, 'Referenced task or user does not exist');
      }
      throw error;
    }
  }

  public async getCommentsByTaskId(taskId: string): Promise<Comment[]> {
    const query = 'SELECT * FROM comments WHERE task_id = $1 AND deleted_at IS NULL ORDER BY created_at ASC';
    const values = [taskId];

    const result = await pool.query(query, values);

    return result.rows.map((row: Record<string, unknown>) => new Comment({
      commentId: row.comment_id as string,
      taskId: row.task_id as string,
      authorId: row.author_id as string,
      content: row.content as string,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  }
}