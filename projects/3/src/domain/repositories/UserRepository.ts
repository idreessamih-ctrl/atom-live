import pool from "../../config/database";
import { User } from "../entities/User";
import { v4 as uuidv4 } from "uuid";

export class UserRepository {
  async findById(id: string): Promise<User | null> {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    if (result.rows.length === 0) return null;
    return new User(result.rows[0]);
  }

  async findByEmail(tenantId: string, email: string): Promise<User | null> {
    const result = await pool.query(
      "SELECT * FROM users WHERE tenant_id = $1 AND email = $2",
      [tenantId, email]
    );
    if (result.rows.length === 0) return null;
    return new User(result.rows[0]);
  }

  async create(data: {
    tenantId: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
  }): Promise<User> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const result = await pool.query(
      `INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, true, $7, $7)
       RETURNING *`,
      [id, data.tenantId, data.email, data.passwordHash, data.firstName, data.lastName, now]
    );
    return new User(result.rows[0]);
  }

  async update(id: string, data: Partial<{
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    isActive: boolean;
    lastLoginAt: string;
  }>): Promise<User | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.firstName !== undefined) {
      fields.push(`first_name = $${paramIndex++}`);
      values.push(data.firstName);
    }
    if (data.lastName !== undefined) {
      fields.push(`last_name = $${paramIndex++}`);
      values.push(data.lastName);
    }
    if (data.avatarUrl !== undefined) {
      fields.push(`avatar_url = $${paramIndex++}`);
      values.push(data.avatarUrl);
    }
    if (data.isActive !== undefined) {
      fields.push(`is_active = $${paramIndex++}`);
      values.push(data.isActive);
    }
    if (data.lastLoginAt !== undefined) {
      fields.push(`last_login_at = $${paramIndex++}`);
      values.push(data.lastLoginAt);
    }

    if (fields.length === 0) return this.findById(id);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(id);

    const result = await pool.query(
      `UPDATE users SET ${fields.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      values
    );
    if (result.rows.length === 0) return null;
    return new User(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM users WHERE id = $1", [id]);
    return result.rowCount !== null && result.rowCount > 0;
  }

  async findByTenant(tenantId: string): Promise<User[]> {
    const result = await pool.query(
      "SELECT * FROM users WHERE tenant_id = $1 ORDER BY created_at DESC",
      [tenantId]
    );
    return result.rows.map((row) => new User(row));
  }
}

export const userRepository = new UserRepository();