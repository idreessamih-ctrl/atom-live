import pool from "../../config/database";
import { Task, TaskData } from "../entities/Task";
import { v4 as uuidv4 } from "uuid";

export class TaskRepository {
  public async findById(id: string): Promise<Task | null> {
    const result = await pool.query(
      `SELECT id, project_id, tenant_id, title, description, status, priority, 
              assignee_id, created_by, due_date, created_at, updated_at
       FROM tasks 
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Task(this.mapRowToData(result.rows[0]));
  }

  public async findByProject(projectId: string): Promise<Task[]> {
    const result = await pool.query(
      `SELECT id, project_id, tenant_id, title, description, status, priority, 
              assignee_id, created_by, due_date, created_at, updated_at
       FROM tasks 
       WHERE project_id = $1
       ORDER BY created_at DESC`,
      [projectId]
    );

    return result.rows.map((row) => new Task(this.mapRowToData(row)));
  }

  public async findByAssignee(assigneeId: string): Promise<Task[]> {
    const result = await pool.query(
      `SELECT id, project_id, tenant_id, title, description, status, priority, 
              assignee_id, created_by, due_date, created_at, updated_at
       FROM tasks 
       WHERE assignee_id = $1
       ORDER BY created_at DESC`,
      [assigneeId]
    );

    return result.rows.map((row) => new Task(this.mapRowToData(row)));
  }

  public async findByTenant(tenantId: string): Promise<Task[]> {
    const result = await pool.query(
      `SELECT id, project_id, tenant_id, title, description, status, priority, 
              assignee_id, created_by, due_date, created_at, updated_at
       FROM tasks 
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId]
    );

    return result.rows.map((row) => new Task(this.mapRowToData(row)));
  }

  public async create(data: Omit<TaskData, "id" | "createdAt" | "updatedAt">): Promise<Task> {
    const id = uuidv4();
    const now = new Date();

    const result = await pool.query(
      `INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, 
                          assignee_id, created_by, due_date, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, project_id, tenant_id, title, description, status, priority, 
                assignee_id, created_by, due_date, created_at, updated_at`,
      [
        id,
        data.projectId,
        data.tenantId,
        data.title,
        data.description,
        data.status,
        data.priority,
        data.assigneeId || null,
        data.createdBy,
        data.dueDate || null,
        now,
        now,
      ]
    );

    return new Task(this.mapRowToData(result.rows[0]));
  }

  public async update(id: string, data: Partial<Omit<TaskData, "id" | "createdAt" | "updatedAt">>): Promise<Task | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.title !== undefined) {
      fields.push(`title = $${paramIndex++}`);
      values.push(data.title);
    }
    if (data.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(data.description);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(data.status);
    }
    if (data.priority !== undefined) {
      fields.push(`priority = $${paramIndex++}`);
      values.push(data.priority);
    }
    if (data.assigneeId !== undefined) {
      fields.push(`assignee_id = $${paramIndex++}`);
      values.push(data.assigneeId);
    }
    if (data.dueDate !== undefined) {
      fields.push(`due_date = $${paramIndex++}`);
      values.push(data.dueDate);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
      `UPDATE tasks SET ${fields.join(", ")} 
       WHERE id = $${paramIndex}
       RETURNING id, project_id, tenant_id, title, description, status, priority, 
                assignee_id, created_by, due_date, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Task(this.mapRowToData(result.rows[0]));
  }

  public async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM tasks WHERE id = $1", [id]);
    return (result.rowCount ?? 0) > 0;
  }

  private mapRowToData(row: Record<string, unknown>): TaskData {
    return {
      id: row.id as string,
      projectId: row.project_id as string,
      tenantId: row.tenant_id as string,
      title: row.title as string,
      description: (row.description as string) || "",
      status: row.status as "todo" | "in_progress" | "review" | "done",
      priority: row.priority as "low" | "medium" | "high" | "critical",
      assigneeId: (row.assignee_id as string) || undefined,
      createdBy: row.created_by as string,
      dueDate: (row.due_date as string) || undefined,
      createdAt: new Date(row.created_at as string),
      updatedAt: new Date(row.updated_at as string),
    };
  }
}

export const taskRepository = new TaskRepository();