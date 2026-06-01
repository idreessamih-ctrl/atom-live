import pool from "../../config/database";
import { User, UserData } from "../entities/User";
import { v4 as uuidv4 } from "uuid";

export class UserRepository {
  public async findByEmail(email: string, tenantId: string): Promise<User | null> {
    const result = await pool.query(
      `SELECT id, tenant_id, email, password_hash, first_name, last_name, 
              role, is_active, date_of_birth::text, created_at, updated_at
       FROM users 
       WHERE email = $1 AND tenant_id = $2`,
      [email, tenantId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new User(this.mapRowToData(result.rows[0]));
  }

  public async findById(id: string): Promise<User | null> {
    const result = await pool.query(
      `SELECT id, tenant_id, email, password_hash, first_name, last_name, 
              role, is_active, date_of_birth::text, created_at, updated_at
       FROM users 
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new User(this.mapRowToData(result.rows[0]));
  }

  public async findByTenant(tenantId: string): Promise<User[]> {
    const result = await pool.query(
      `SELECT id, tenant_id, email, password_hash, first_name, last_name, 
              role, is_active, date_of_birth::text, created_at, updated_at
       FROM users 
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId]
    );

    return result.rows.map((row) => new User(this.mapRowToData(row)));
  }

  public async create(data: Omit<UserData, "id" | "createdAt" | "updatedAt">): Promise<User> {
    const id = uuidv4();
    const now = new Date();

    const result = await pool.query(
      `INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, date_of_birth, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, tenant_id, email, password_hash, first_name, last_name, 
                role, is_active, date_of_birth::text, created_at, updated_at`,
      [
        id,
        data.tenantId,
        data.email,
        data.passwordHash,
        data.firstName,
        data.lastName,
        data.role,
        data.isActive,
        data.dateOfBirth || null,
        now,
        now,
      ]
    );

    return new User(this.mapRowToData(result.rows[0]));
  }

  public async update(id: string, data: Partial<Omit<UserData, "id" | "createdAt" | "updatedAt">>): Promise<User | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(data.email);
    }
    if (data.passwordHash !== undefined) {
      fields.push(`password_hash = $${paramIndex++}`);
      values.push(data.passwordHash);
    }
    if (data.firstName !== undefined) {
      fields.push(`first_name = $${paramIndex++}`);
      values.push(data.firstName);
    }
    if (data.lastName !== undefined) {
      fields.push(`last_name = $${paramIndex++}`);
      values.push(data.lastName);
    }
    if (data.role !== undefined) {
      fields.push(`role = $${paramIndex++}`);
      values.push(data.role);
    }
    if (data.isActive !== undefined) {
      fields.push(`is_active = $${paramIndex++}`);
      values.push(data.isActive);
    }
    if (data.dateOfBirth !== undefined) {
      fields.push(`date_of_birth = $${paramIndex++}`);
      values.push(data.dateOfBirth);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
      `UPDATE users SET ${fields.join(", ")} 
       WHERE id = $${paramIndex}
       RETURNING id, tenant_id, email, password_hash, first_name, last_name, 
                role, is_active, date_of_birth::text, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new User(this.mapRowToData(result.rows[0]));
  }

  public async delete(id: string): Promise<boolean> {
    const result = await pool.query("DELETE FROM users WHERE id = $1", [id]);
    return (result.rowCount ?? 0) > 0;
  }

  private mapRowToData(row: Record<string, unknown>): UserData {
    return {
      id: row.id as string,
      tenantId: row.tenant_id as string,
      email: row.email as string,
      passwordHash: row.password_hash as string,
      firstName: row.first_name as string,
      lastName: row.last_name as string,
      role: row.role as "admin" | "org_admin" | "member",
      isActive: row.is_active as boolean,
      dateOfBirth: (row.date_of_birth as string) || undefined,
      createdAt: new Date(row.created_at as string),
      updatedAt: new Date(row.updated_at as string),
    };
  }
}

export const userRepository = new UserRepository();