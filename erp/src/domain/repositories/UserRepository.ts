import { query } from '../../config/database';
import { User, UserSchema } from '../entities/User';
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export class UserRepository {
  public async findAll(companyId: string): Promise<User[]> {
    const result = await query(
      `SELECT u.*, r.role_name 
       FROM users u 
       LEFT JOIN roles r ON u.role_id = r.role_id 
       WHERE u.company_id = $1 AND u.deleted_at IS NULL 
       ORDER BY u.created_at DESC`,
      [companyId]
    );
    return result.rows.map((row) => new User(this.mapRowToUser(row)));
  }

  public async findById(userId: string): Promise<User | null> {
    const result = await query(
      `SELECT u.*, r.role_name 
       FROM users u 
       LEFT JOIN roles r ON u.role_id = r.role_id 
       WHERE u.user_id = $1 AND u.deleted_at IS NULL`,
      [userId]
    );
    if (result.rows.length === 0) return null;
    return new User(this.mapRowToUser(result.rows[0]));
  }

  public async findByEmail(email: string): Promise<User | null> {
    const result = await query(
      `SELECT u.*, r.role_name 
       FROM users u 
       LEFT JOIN roles r ON u.role_id = r.role_id 
       WHERE u.email = $1 AND u.deleted_at IS NULL`,
      [email]
    );
    if (result.rows.length === 0) return null;
    return new User(this.mapRowToUser(result.rows[0]));
  }

  public async findByUsername(username: string): Promise<User | null> {
    const result = await query(
      `SELECT u.*, r.role_name 
       FROM users u 
       LEFT JOIN roles r ON u.role_id = r.role_id 
       WHERE u.username = $1 AND u.deleted_at IS NULL`,
      [username]
    );
    if (result.rows.length === 0) return null;
    return new User(this.mapRowToUser(result.rows[0]));
  }

  public async create(userData: Omit<User, 'toJSON'>): Promise<User> {
    const userId = uuidv4();
    const now = new Date().toISOString();
    
    const result = await query(
      `INSERT INTO users (user_id, employee_id, company_id, username, email, password_hash, role_id, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        userId,
        userData.employeeId,
        userData.companyId,
        userData.username,
        userData.email,
        userData.passwordHash,
        userData.roleId,
        userData.isActive,
        now,
        now,
      ]
    );
    
    return new User(this.mapRowToUser(result.rows[0]));
  }

  public async update(userId: string, userData: Partial<User>): Promise<User | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (userData.employeeId !== undefined) {
      fields.push(`employee_id = $${paramIndex++}`);
      values.push(userData.employeeId);
    }
    if (userData.username !== undefined) {
      fields.push(`username = $${paramIndex++}`);
      values.push(userData.username);
    }
    if (userData.email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(userData.email);
    }
    if (userData.passwordHash !== undefined) {
      fields.push(`password_hash = $${paramIndex++}`);
      values.push(userData.passwordHash);
    }
    if (userData.roleId !== undefined) {
      fields.push(`role_id = $${paramIndex++}`);
      values.push(userData.roleId);
    }
    if (userData.isActive !== undefined) {
      fields.push(`is_active = $${paramIndex++}`);
      values.push(userData.isActive);
    }
    if (userData.isLocked !== undefined) {
      fields.push(`is_locked = $${paramIndex++}`);
      values.push(userData.isLocked);
    }
    if (userData.failedLoginAttempts !== undefined) {
      fields.push(`failed_login_attempts = $${paramIndex++}`);
      values.push(userData.failedLoginAttempts);
    }
    if (userData.lastLoginAt !== undefined) {
      fields.push(`last_login_at = $${paramIndex++}`);
      values.push(userData.lastLoginAt);
    }

    if (fields.length === 0) return this.findById(userId);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(userId);

    const result = await query(
      `UPDATE users SET ${fields.join(", ")} WHERE user_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      values
    );

    if (result.rows.length === 0) return null;
    return new User(this.mapRowToUser(result.rows[0]));
  }

  public async softDelete(userId: string): Promise<boolean> {
    const result = await query(
      `UPDATE users SET deleted_at = $1, updated_at = $1 WHERE user_id = $2 AND deleted_at IS NULL`,
      [new Date().toISOString(), userId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  public async updateLoginAttempts(userId: string, attempts: number): Promise<void> {
    await query(
      `UPDATE users SET failed_login_attempts = $1, is_locked = $2 WHERE user_id = $3`,
      [attempts, attempts >= 5, userId]
    );
  }

  public async updateLastLogin(userId: string): Promise<void> {
    await query(
      `UPDATE users SET last_login_at = $1, failed_login_attempts = 0, is_locked = FALSE WHERE user_id = $2`,
      [new Date().toISOString(), userId]
    );
  }

  private mapRowToUser(row: Record<string, any>): any {
    return {
      userId: row.user_id,
      employeeId: row.employee_id,
      companyId: row.company_id,
      username: row.username,
      email: row.email,
      passwordHash: row.password_hash,
      roleId: row.role_id,
      isActive: row.is_active,
      isLocked: row.is_locked,
      failedLoginAttempts: row.failed_login_attempts,
      lastLoginAt: row.last_login_at instanceof Date ? row.last_login_at.toISOString() : row.last_login_at,
      passwordChangedAt: row.password_changed_at instanceof Date ? row.password_changed_at.toISOString() : row.password_changed_at,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
      deletedAt: row.deleted_at instanceof Date ? row.deleted_at.toISOString() : row.deleted_at,
    };
  }
}

export const userRepository = new UserRepository();