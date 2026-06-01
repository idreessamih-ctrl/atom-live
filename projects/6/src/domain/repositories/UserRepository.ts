import pool from "../../config/database";
import { User, CreateUserSchema, UpdateUserSchema, UserRoleType } from "../entities/User";
import { v4 as uuidv4 } from "uuid";
import bcryptjs from "bcryptjs";
import { z } from "zod";

export class UserRepository {
  public async create(data: z.infer<typeof CreateUserSchema>): Promise<User> {
    const validationResult = CreateUserSchema.safeParse(data);
    if (!validationResult.success) {
      throw new AppError(400, `Validation error: ${validationResult.error.issues.map(e => e.message).join(", ")}`);
    }

    const { email, password, displayName, role } = validationResult.data;
    const userId = uuidv4();
    const passwordHash = await bcryptjs.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (user_id, email, password_hash, display_name, role, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING *`,
      [userId, email, passwordHash, displayName, role]
    );

    return new User({
      userId: result.rows[0].user_id,
      email: result.rows[0].email,
      passwordHash: result.rows[0].password_hash,
      displayName: result.rows[0].display_name,
      role: result.rows[0].role as UserRoleType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findById(userId: string): Promise<User | null> {
    const result = await pool.query(
      `SELECT * FROM users WHERE user_id = $1 AND deleted_at IS NULL`,
      [userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new User({
      userId: result.rows[0].user_id,
      email: result.rows[0].email,
      passwordHash: result.rows[0].password_hash,
      displayName: result.rows[0].display_name,
      role: result.rows[0].role as UserRoleType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findByEmail(email: string): Promise<User | null> {
    const result = await pool.query(
      `SELECT * FROM users WHERE email = $1 AND deleted_at IS NULL`,
      [email]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new User({
      userId: result.rows[0].user_id,
      email: result.rows[0].email,
      passwordHash: result.rows[0].password_hash,
      displayName: result.rows[0].display_name,
      role: result.rows[0].role as UserRoleType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findAll(page: number = 1, limit: number = 20): Promise<{ users: User[]; total: number }> {
    const offset = (page - 1) * limit;
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM users WHERE deleted_at IS NULL`
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await pool.query(
      `SELECT * FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    const users = result.rows.map(
      (row: Record<string, unknown>) =>
        new User({
          userId: row.user_id as string,
          email: row.email as string,
          passwordHash: row.password_hash as string,
          displayName: row.display_name as string,
          role: row.role as UserRoleType,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );

    return { users, total };
  }

  public async update(userId: string, data: z.infer<typeof UpdateUserSchema>): Promise<User | null> {
    const existingUser = await this.findById(userId);
    if (!existingUser) {
      return null;
    }

    const validationResult = UpdateUserSchema.safeParse(data);
    if (!validationResult.success) {
      throw new AppError(400, `Validation error: ${validationResult.error.issues.map(e => e.message).join(", ")}`);
    }

    const updateFields: string[] = [];
    const updateValues: unknown[] = [];
    let paramIndex = 1;

    if (validationResult.data.email !== undefined) {
      updateFields.push(`email = $${paramIndex++}`);
      updateValues.push(validationResult.data.email);
    }
    if (validationResult.data.displayName !== undefined) {
      updateFields.push(`display_name = $${paramIndex++}`);
      updateValues.push(validationResult.data.displayName);
    }
    if (validationResult.data.role !== undefined) {
      updateFields.push(`role = $${paramIndex++}`);
      updateValues.push(validationResult.data.role);
    }

    if (updateFields.length === 0) {
      return existingUser;
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(userId);

    const result = await pool.query(
      `UPDATE users SET ${updateFields.join(", ")} WHERE user_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      updateValues
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new User({
      userId: result.rows[0].user_id,
      email: result.rows[0].email,
      passwordHash: result.rows[0].password_hash,
      displayName: result.rows[0].display_name,
      role: result.rows[0].role as UserRoleType,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async softDelete(userId: string): Promise<boolean> {
    const result = await pool.query(
      `UPDATE users SET deleted_at = NOW(), updated_at = NOW() WHERE user_id = $1 AND deleted_at IS NULL RETURNING *`,
      [userId]
    );
    return result.rows.length > 0;
  }

  public async verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    return bcryptjs.compare(plainPassword, hashedPassword);
  }

  public async getProjectMembers(projectId: string): Promise<User[]> {
    const result = await pool.query(
      `SELECT u.* FROM users u
       INNER JOIN project_members pm ON u.user_id = pm.user_id
       WHERE pm.project_id = $1 AND u.deleted_at IS NULL`,
      [projectId]
    );

    return result.rows.map(
      (row: Record<string, unknown>) =>
        new User({
          userId: row.user_id as string,
          email: row.email as string,
          passwordHash: row.password_hash as string,
          displayName: row.display_name as string,
          role: row.role as UserRoleType,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );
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

export default new UserRepository();