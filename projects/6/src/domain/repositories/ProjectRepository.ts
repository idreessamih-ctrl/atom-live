import pool from "../../config/database";
import { Project, CreateProjectSchema, UpdateProjectSchema, ProjectStatusType } from "../entities/Project";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export class ProjectRepository {
  public async create(data: z.infer<typeof CreateProjectSchema>, ownerId: string): Promise<Project> {
    const validationResult = CreateProjectSchema.safeParse(data);
    if (!validationResult.success) {
      throw new AppError(400, `Validation error: ${validationResult.error.issues.map(e => e.message).join(", ")}`);
    }

    const projectId = uuidv4();
    const { title, description, status } = validationResult.data;

    const result = await pool.query(
      `INSERT INTO projects (project_id, owner_id, title, description, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING *`,
      [projectId, ownerId, title, description || null, status]
    );

    // Add owner as project member with owner role
    await pool.query(
      `INSERT INTO project_members (membership_id, project_id, user_id, role, joined_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [uuidv4(), projectId, ownerId, "owner"]
    );

    return new Project({
      projectId: result.rows[0].project_id,
      ownerId: result.rows[0].owner_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      status: result.rows[0].status as ProjectStatusType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findById(projectId: string): Promise<Project | null> {
    const result = await pool.query(
      `SELECT * FROM projects WHERE project_id = $1 AND deleted_at IS NULL`,
      [projectId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Project({
      projectId: result.rows[0].project_id,
      ownerId: result.rows[0].owner_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      status: result.rows[0].status as ProjectStatusType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findAll(
    userId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ projects: Project[]; total: number }> {
    const offset = (page - 1) * limit;

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM projects p
       INNER JOIN project_members pm ON p.project_id = pm.project_id
       WHERE pm.user_id = $1 AND p.deleted_at IS NULL`,
      [userId]
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await pool.query(
      `SELECT p.* FROM projects p
       INNER JOIN project_members pm ON p.project_id = pm.project_id
       WHERE pm.user_id = $1 AND p.deleted_at IS NULL
       ORDER BY p.created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    const projects = result.rows.map(
      (row: Record<string, unknown>) =>
        new Project({
          projectId: row.project_id as string,
          ownerId: row.owner_id as string,
          title: row.title as string,
          description: row.description as string | null,
          status: row.status as ProjectStatusType,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );

    return { projects, total };
  }

  public async update(
    projectId: string,
    data: z.infer<typeof UpdateProjectSchema>
  ): Promise<Project | null> {
    const existingProject = await this.findById(projectId);
    if (!existingProject) {
      return null;
    }

    const validationResult = UpdateProjectSchema.safeParse(data);
    if (!validationResult.success) {
      throw new AppError(400, `Validation error: ${validationResult.error.issues.map(e => e.message).join(", ")}`);
    }

    const updateFields: string[] = [];
    const updateValues: unknown[] = [];
    let paramIndex = 1;

    if (validationResult.data.title !== undefined) {
      updateFields.push(`title = $${paramIndex++}`);
      updateValues.push(validationResult.data.title);
    }
    if (validationResult.data.description !== undefined) {
      updateFields.push(`description = $${paramIndex++}`);
      updateValues.push(validationResult.data.description);
    }
    if (validationResult.data.status !== undefined) {
      updateFields.push(`status = $${paramIndex++}`);
      updateValues.push(validationResult.data.status);
    }

    if (updateFields.length === 0) {
      return existingProject;
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(projectId);

    const result = await pool.query(
      `UPDATE projects SET ${updateFields.join(", ")} WHERE project_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      updateValues
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Project({
      projectId: result.rows[0].project_id,
      ownerId: result.rows[0].owner_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      status: result.rows[0].status as ProjectStatusType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async softDelete(projectId: string): Promise<boolean> {
    const result = await pool.query(
      `UPDATE projects SET deleted_at = NOW(), updated_at = NOW() WHERE project_id = $1 AND deleted_at IS NULL RETURNING *`,
      [projectId]
    );
    return result.rows.length > 0;
  }

  public async addMember(
    projectId: string,
    userId: string,
    role: string = "member"
  ): Promise<boolean> {
    try {
      await pool.query(
        `INSERT INTO project_members (membership_id, project_id, user_id, role, joined_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (project_id, user_id) DO UPDATE SET role = $4`,
        [uuidv4(), projectId, userId, role]
      );
      return true;
    } catch (error) {
      console.error("Error adding project member:", error);
      return false;
    }
  }

  public async removeMember(projectId: string, userId: string): Promise<boolean> {
    const result = await pool.query(
      `DELETE FROM project_members WHERE project_id = $1 AND user_id = $2 RETURNING *`,
      [projectId, userId]
    );
    return result.rows.length > 0;
  }

  public async isMember(projectId: string, userId: string): Promise<boolean> {
    const result = await pool.query(
      `SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2`,
      [projectId, userId]
    );
    return result.rows.length > 0;
  }

  public async getProjectTaskCount(projectId: string): Promise<number> {
    const result = await pool.query(
      `SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL`,
      [projectId]
    );
    return parseInt(result.rows[0].count, 10);
  }
}

class AppError extends Error {
  public statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
  }
}

export default new ProjectRepository();