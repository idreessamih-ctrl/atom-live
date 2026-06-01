import { Context, Next } from 'hono';
import crypto from 'crypto';

const PUBLIC_PATHS = ['/health', '/setup', '/login', '/auth/login', '/webhooks/github'];

function verifyToken(token: string, apiKey: string): boolean {
  try {
    if (token === apiKey) return true;
    const parts = token.split(':');
    if (parts.length === 2) {
      const key = crypto.createHash('sha256').update(apiKey).digest();
      const iv = Buffer.from(parts[0]!, 'hex');
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      let decrypted = decipher.update(parts[1]!, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted === apiKey;
    }
    return false;
  } catch {
    return false;
  }
}

export function generateAuthCookie(apiKey: string): string {
  const key = crypto.createHash('sha256').update(apiKey).digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(apiKey, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const token = `${iv.toString('hex')}:${encrypted}`;
  return `atom_token=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`;
}

export async function authMiddleware(c: Context, next: Next): Promise<void> {
  const path = c.req.path;
  if (PUBLIC_PATHS.some(p => path === `/api${p}` || path.startsWith(`/api${p}/`))) {
    return next();
  }

  const apiKey = process.env.ATOM_API_KEY;
  if (!apiKey || apiKey === '***' || apiKey === 'change-me-32-char-hex-key') {
    return next();
  }

  const authHeader = c.req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    if (verifyToken(token, apiKey)) return next();
  }

  const cookie = c.req.header('Cookie') || '';
  const tokenMatch = cookie.match(/atom_token=([^;]+)/);
  if (tokenMatch?.[1]) {
    if (verifyToken(tokenMatch[1], apiKey)) return next();
  }

  return c.json({ error: 'Unauthorized - invalid or missing ATOM_API_KEY' }, 401);
}
