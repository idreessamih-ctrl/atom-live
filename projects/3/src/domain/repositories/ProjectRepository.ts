import pool from "../../config/database";
import { Project } from "../entities/Project";
import { v4 as uuidv4 } from "uuid";

export class ProjectRepository {
  async findById(id: string): Promise<Project | null> {
    const result = await pool.query("SELECT * FROM projects WHERE id = $1", [id]);
    if (result.rows.length === 0) return null;
    return new Project(result.rows[0]);
  }

  async findByTenant(tenantId: string): Promise<Project[]> {
    const result = await pool.query(
      "SELECT * FROM projects WHERE tenant_id = $1 ORDER BY created_at DESC",
      [tenantId]
    );
    return result.rows.map((row) => new Project(row));
  }

  async findByOwner(ownerId: string): Promise<Project[]> {
    const result = await pool.query(
      "SELECT * FROM projects WHERE owner_id = $1 ORDER BY created_at DESC",
      [ownerId]
    );
    return result.rows.map((row) => new Project(row));
  }

  async create(data: {
    tenantId: string;
    name: string;
    description: string | null;
    ownerId: string;
  }): Promise<Project> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const result = await pool.query(
      `INSERT INTO projects (id, tenant_id, name, description, owner_id, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'active', $6, $6)
       RETURNING *`,
      [id, data.tenantId, data.name, data.description, data.ownerId, now]
    );
    return new Project(result.rows[0]);
  }

  async update(id: string, data: Partial<{
    name: string;
    description: string | null;
    status: "active" | "archived" | "completed";
  }>): Promise<Project | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${paramIndex++}`);
      values.push(data.name);
    }
    if (data.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(data.description);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(data.status);
    }

    if (fields.length === 0) return this.findById(id);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(id);

    const result = await pool.query(
      `UPDATE projects SET ${fields.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      values
    );
    if (result.rows.length === 0) return null;
    return new Project(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM projects WHERE id = $1", [id]);
    return result.rowCount !== null && result.rowCount > 0;
  }
}

export const projectRepository = new ProjectRepository();