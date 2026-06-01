import { Hono } from 'hono';
import { pool } from '../lib/db-init';
import { setSetting, getSetting } from '../lib/settings';
import { authLimiter } from '../middleware/rate-limiter';
import { generateAuthCookie } from '../middleware/auth';
import crypto from 'crypto';

export const authRoutes = new Hono();

function encryptPassword(password: string, masterKey?: string): string {
  const key = crypto.createHash('sha256').update(masterKey || 'atom-n8n-secrets-key').digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(password, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

function verifyPassword(password: string, encrypted: string, masterKey?: string): boolean {
  try {
    const key = crypto.createHash('sha256').update(masterKey || 'atom-n8n-secrets-key').digest();
    const parts = encrypted.split(':');
    if (parts.length !== 2) return false;
    const iv = Buffer.from(parts[0]!, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    let decrypted = decipher.update(parts[1]!, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted === password;
  } catch { return false; }
}

// POST /api/setup — One-time initial setup
authRoutes.post('/setup', authLimiter, async (c) => {
  try {
    const existing = await getSetting(pool, 'admin_password');
    if (existing) return c.json({ error: 'Already set up. Use /api/auth/login instead.' }, 400);

    const { password } = await c.req.json();
    if (!password || typeof password !== 'string' || password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters.' }, 400);
    }

    const encrypted = encryptPassword(password, process.env.SECRETS_MASTER_KEY);
    await setSetting(pool, 'admin_password', encrypted);

    const apiKey = process.env.ATOM_API_KEY || crypto.randomBytes(16).toString('hex');
    const cookie = generateAuthCookie(apiKey);
    c.header('Set-Cookie', cookie);

    return c.json({ success: true, message: 'Setup complete. You are now logged in.' });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// POST /api/auth/login — Login
authRoutes.post('/auth/login', authLimiter, async (c) => {
  try {
    const { password } = await c.req.json();
    if (!password) return c.json({ error: 'Password is required.' }, 400);

    const stored = await getSetting(pool, 'admin_password');
    if (!stored) return c.json({ error: 'Not set up yet. Use /api/setup first.' }, 400);

    if (!verifyPassword(password, stored.value, process.env.SECRETS_MASTER_KEY)) {
      return c.json({ error: 'Invalid password.' }, 401);
    }

    const apiKey = process.env.ATOM_API_KEY || 'atom-dev-key';
    const cookie = generateAuthCookie(apiKey);
    c.header('Set-Cookie', cookie);

    return c.json({ success: true, message: 'Logged in successfully.' });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// POST /api/login — Alias
authRoutes.post('/login', authLimiter, async (c) => c.redirect('/api/auth/login'));

// GET /api/auth/status
authRoutes.get('/auth/status', async (c) => c.json({ success: true }));
