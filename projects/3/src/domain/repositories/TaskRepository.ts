import pool from "../../config/database";
import { Task } from "../entities/Task";
import { v4 as uuidv4 } from "uuid";

export class TaskRepository {
  async findById(id: string): Promise<Task | null> {
    const result = await pool.query("SELECT * FROM tasks WHERE id = $1", [id]);
    if (result.rows.length === 0) return null;
    return new Task(result.rows[0]);
  }

  async findByProject(projectId: string): Promise<Task[]> {
    const result = await pool.query(
      "SELECT * FROM tasks WHERE project_id = $1 ORDER BY created_at DESC",
      [projectId]
    );
    return result.rows.map((row) => new Task(row));
  }

  async findByAssignee(assigneeId: string): Promise<Task[]> {
    const result = await pool.query(
      "SELECT * FROM tasks WHERE assignee_id = $1 ORDER BY created_at DESC",
      [assigneeId]
    );
    return result.rows.map((row) => new Task(row));
  }

  async findByTenant(tenantId: string): Promise<Task[]> {
    const result = await pool.query(
      "SELECT * FROM tasks WHERE tenant_id = $1 ORDER BY created_at DESC",
      [tenantId]
    );
    return result.rows.map((row) => new Task(row));
  }

  async create(data: {
    projectId: string;
    tenantId: string;
    title: string;
    description: string | null;
    assigneeId: string | null;
    priority: "low" | "medium" | "high" | "urgent";
    dueDate: string | null;
  }): Promise<Task> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const result = await pool.query(
      `INSERT INTO tasks (id, project_id, tenant_id, title, description, assignee_id, status, priority, due_date, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'todo', $7, $8, $9, $9)
       RETURNING *`,
      [id, data.projectId, data.tenantId, data.title, data.description, data.assigneeId, data.priority, data.dueDate, now]
    );
    return new Task(result.rows[0]);
  }

  async update(id: string, data: Partial<{
    title: string;
    description: string | null;
    assigneeId: string | null;
    status: "todo" | "in_progress" | "done" | "blocked";
    priority: "low" | "medium" | "high" | "urgent";
    dueDate: string | null;
  }>): Promise<Task | null> {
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
    if (data.assigneeId !== undefined) {
      fields.push(`assignee_id = $${paramIndex++}`);
      values.push(data.assigneeId);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(data.status);
    }
    if (data.priority !== undefined) {
      fields.push(`priority = $${paramIndex++}`);
      values.push(data.priority);
    }
    if (data.dueDate !== undefined) {
      fields.push(`due_date = $${paramIndex++}`);
      values.push(data.dueDate);
    }

    if (fields.length === 0) return this.findById(id);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(id);

    const result = await pool.query(
      `UPDATE tasks SET ${fields.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      values
    );
    if (result.rows.length === 0) return null;
    return new Task(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM tasks WHERE id = $1", [id]);
    return result.rowCount !== null && result.rowCount > 0;
  }
}

export const taskRepository = new TaskRepository();