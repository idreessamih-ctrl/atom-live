import pool from "../../config/database";
import { Project, ProjectData } from "../entities/Project";
import { v4 as uuidv4 } from "uuid";

export class ProjectRepository {
  public async findById(id: string): Promise<Project | null> {
    const result = await pool.query(
      `SELECT id, tenant_id, name, description, status, owner_id, created_at, updated_at
       FROM projects 
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Project(this.mapRowToData(result.rows[0]));
  }

  public async findByTenant(tenantId: string): Promise<Project[]> {
    const result = await pool.query(
      `SELECT id, tenant_id, name, description, status, owner_id, created_at, updated_at
       FROM projects 
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId]
    );

    return result.rows.map((row) => new Project(this.mapRowToData(row)));
  }

  public async findByOwner(ownerId: string): Promise<Project[]> {
    const result = await pool.query(
      `SELECT id, tenant_id, name, description, status, owner_id, created_at, updated_at
       FROM projects 
       WHERE owner_id = $1
       ORDER BY created_at DESC`,
      [ownerId]
    );

    return result.rows.map((row) => new Project(this.mapRowToData(row)));
  }

  public async findByMember(userId: string): Promise<Project[]> {
    const result = await pool.query(
      `SELECT p.id, p.tenant_id, p.name, p.description, p.status, p.owner_id, p.created_at, p.updated_at
       FROM projects p
       INNER JOIN project_members pm ON p.id = pm.project_id
       WHERE pm.user_id = $1
       ORDER BY p.created_at DESC`,
      [userId]
    );

    return result.rows.map((row) => new Project(this.mapRowToData(row)));
  }

  public async create(data: Omit<ProjectData, "id" | "createdAt" | "updatedAt">): Promise<Project> {
    const id = uuidv4();
    const now = new Date();

    const result = await pool.query(
      `INSERT INTO projects (id, tenant_id, name, description, status, owner_id, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, tenant_id, name, description, status, owner_id, created_at, updated_at`,
      [id, data.tenantId, data.name, data.description, data.status, data.ownerId, now, now]
    );

    // Add owner as project member
    await pool.query(
      `INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [id, data.ownerId]
    );

    return new Project(this.mapRowToData(result.rows[0]));
  }

  public async update(id: string, data: Partial<Omit<ProjectData, "id" | "createdAt" | "updatedAt">>): Promise<Project | null> {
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
    if (data.ownerId !== undefined) {
      fields.push(`owner_id = $${paramIndex++}`);
      values.push(data.ownerId);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
      `UPDATE projects SET ${fields.join(", ")} 
       WHERE id = $${paramIndex}
       RETURNING id, tenant_id, name, description, status, owner_id, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Project(this.mapRowToData(result.rows[0]));
  }

  public async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM projects WHERE id = $1", [id]);
    return (result.rowCount ?? 0) > 0;
  }

  public async addMember(projectId: string, userId: string, role: string = "member"): Promise<void> {
    await pool.query(
      `INSERT INTO project_members (project_id, user_id, role) 
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id, user_id) DO UPDATE SET role = $3`,
      [projectId, userId, role]
    );
  }

  public async removeMember(projectId: string, userId: string): Promise<void> {
    await pool.query(
      `DELETE FROM project_members WHERE project_id = $1 AND user_id = $2`,
      [projectId, userId]
    );
  }

  public async getMembers(projectId: string): Promise<Array<{ userId: string; role: string; joinedAt: Date }>> {
    const result = await pool.query(
      `SELECT user_id, role, joined_at FROM project_members WHERE project_id = $1`,
      [projectId]
    );

    return result.rows.map((row) => ({
      userId: row.user_id as string,
      role: row.role as string,
      joinedAt: new Date(row.joined_at as string),
    }));
  }

  private mapRowToData(row: Record<string, unknown>): ProjectData {
    return {
      id: row.id as string,
      tenantId: row.tenant_id as string,
      name: row.name as string,
      description: (row.description as string) || "",
      status: row.status as "active" | "archived" | "completed",
      ownerId: row.owner_id as string,
      createdAt: new Date(row.created_at as string),
      updatedAt: new Date(row.updated_at as string),
    };
  }
}

export const projectRepository = new ProjectRepository();