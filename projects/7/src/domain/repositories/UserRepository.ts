import pool from '../../config/database';
import { User, UserSchema } from '../entities/User';
import { AppError } from '../../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

export class UserRepository {
  public async create(user: User): Promise<User> {
    const userId = user.userId || uuidv4();
    const now = new Date().toISOString();

    const query = `
      INSERT INTO users (user_id, email, password_hash, display_name, role, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [userId, user.email, user.passwordHash, user.displayName, user.role, now, now];

    try {
      const result = await pool.query(query, values);
      const row = result.rows[0];
      return new User({
        userId: row.user_id,
        email: row.email,
        passwordHash: row.password_hash,
        displayName: row.display_name,
        role: row.role,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    } catch (error: unknown) {
      if (error instanceof Error && (error as Record<string, unknown>).code === '23505') {
        throw new AppError(409, 'A user with this email already exists');
      }
      throw error;
    }
  }

  public async findByEmail(email: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE email = $1 AND deleted_at IS NULL';
    const values = [email];

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return new User({
      userId: row.user_id,
      email: row.email,
      passwordHash: row.password_hash,
      displayName: row.display_name,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async findById(userId: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE user_id = $1 AND deleted_at IS NULL';
    const values = [userId];

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return new User({
      userId: row.user_id,
      email: row.email,
      passwordHash: row.password_hash,
      displayName: row.display_name,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async update(userId: string, updates: Partial<User>): Promise<User> {
    const existing = await this.findById(userId);
    if (!existing) {
      throw new AppError(404, 'User not found');
    }

    const now = new Date().toISOString();
    const displayName = updates.displayName ?? existing.displayName;
    const role = updates.role ?? existing.role;

    const query = `
      UPDATE users
      SET display_name = $1, role = $2, updated_at = $3
      WHERE user_id = $4 AND deleted_at IS NULL
      RETURNING *
    `;

    const values = [displayName, role, now, userId];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new AppError(404, 'User not found');
    }

    const row = result.rows[0];
    return new User({
      userId: row.user_id,
      email: row.email,
      passwordHash: row.password_hash,
      displayName: row.display_name,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public async softDelete(userId: string): Promise<void> {
    const now = new Date().toISOString();
    const query = 'UPDATE users SET deleted_at = $1 WHERE user_id = $2 AND deleted_at IS NULL';
    const values = [now, userId];

    const result = await pool.query(query, values);
    if (result.rowCount === 0) {
      throw new AppError(404, 'User not found');
    }
  }
}