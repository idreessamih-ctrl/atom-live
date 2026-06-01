import pool from '../../config/database';
import { Project, ProjectSchema } from '../entities/Project';
import { AppError } from '../../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

export class ProjectRepository {
  public async create(project: Project): Promise<Project> {
    const projectId = project.projectId || uuidv4();
    const now = new Date().toISOString();

    const query = `
      INSERT INTO projects (project_id, owner_id, title, description, status, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [projectId, project.ownerId, project.title, project.description, project.status, now, now];

    try {
      const result = await pool.query(query, values);
      const row = result.rows[0];
      return new Project({
        projectId: row.project_id,
        ownerId: row.owner_id,
        title: row.title,
        description: row.description,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    } catch (error: unknown) {
      if (error instanceof Error && (error as Record<string, unknown>).code === '23503') {
        throw new AppError(400, 'Referenced owner does not exist');
      }
      throw error;
    }
  }

  public async findById(projectId: string): Promise<Project | null> {
    const query = 'SELECT * FROM projects WHERE project_id = $1 AND deleted_at IS NULL';
    const values = [projectId];

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return new Project({
      projectId: row.project_id,
      ownerId: row.owner_id,
      title: row.title,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async findByOwnerId(ownerId: string): Promise<Project[]> {
    const query = 'SELECT * FROM projects WHERE owner_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC';
    const values = [ownerId];

    const result = await pool.query(query, values);

    return result.rows.map((row: Record<string, unknown>) => new Project({
      projectId: row.project_id as string,
      ownerId: row.owner_id as string,
      title: row.title as string,
      description: row.description as string | null,
      status: row.status as 'active' | 'archived' | 'completed',
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  }

  public async findAll(): Promise<Project[]> {
    const query = 'SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY created_at DESC';
    const result = await pool.query(query);

    return result.rows.map((row: Record<string, unknown>) => new Project({
      projectId: row.project_id as string,
      ownerId: row.owner_id as string,
      title: row.title as string,
      description: row.description as string | null,
      status: row.status as 'active' | 'archived' | 'completed',
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  }

  public async update(projectId: string, updates: Partial<Project>): Promise<Project> {
    const existing = await this.findById(projectId);
    if (!existing) {
      throw new AppError(404, 'Project not found');
    }

    const now = new Date().toISOString();
    const title = updates.title ?? existing.title;
    const description = updates.description !== undefined ? updates.description : existing.description;
    const status = updates.status ?? existing.status;

    const query = `
      UPDATE projects
      SET title = $1, description = $2, status = $3, updated_at = $4
      WHERE project_id = $5 AND deleted_at IS NULL
      RETURNING *
    `;

    const values = [title, description, status, now, projectId];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new AppError(404, 'Project not found');
    }

    const row = result.rows[0];
    return new Project({
      projectId: row.project_id,
      ownerId: row.owner_id,
      title: row.title,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async softDelete(projectId: string): Promise<void> {
    const now = new Date().toISOString();
    const query = 'UPDATE projects SET deleted_at = $1 WHERE project_id = $2 AND deleted_at IS NULL';
    const values = [now, projectId];

    const result = await pool.query(query, values);
    if (result.rowCount === 0) {
      throw new AppError(404, 'Project not found');
    }
  }
}