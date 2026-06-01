# M6 START — Auth, Login & Setup

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `main`

---

## STEP 0: Clone & Read

```
git clone https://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@github.com/idreessamih-ctrl/atom-n8n.git
cd atom-n8n && git pull origin main
```

Read: `apps/api/src/index.ts`, `apps/api/src/lib/settings.ts`, `apps/api/src/lib/secrets.ts`

---

## STEP 1: Auth Middleware — `apps/api/src/middleware/auth.ts`

JWT-based auth + API key fallback.

```typescript
import { Context, Next } from 'hono';
import { getSetting } from '../lib/settings';
import crypto from 'crypto';

// PUBLIC routes that skip auth
const PUBLIC_PATHS = ['/health', '/setup', '/login', '/auth/login', '/webhooks/github'];

export async function authMiddleware(c: Context, next: Next) {
  // Skip auth for public routes
  if (PUBLIC_PATHS.some(p => c.req.path.startsWith('/api' + p) || c.req.path === '/api' + p)) {
    return next();
  }

  const apiKey = process.env.ATOM_API_KEY;
  if (!apiKey || apiKey === '***') {
    // No API key set — skip auth in dev mode
    return next();
  }

  // Check Authorization header
  const authHeader = c.req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    if (verifyToken(token, apiKey)) return next();
  }

  // Check cookie
  const cookie = c.req.header('Cookie') || '';
  const tokenMatch = cookie.match(/atom_token=([^;]+)/);
  if (tokenMatch?.[1]) {
    if (verifyToken(tokenMatch[1], apiKey)) return next();
  }

  return c.json({ error: 'Unauthorized - invalid or missing ATOM_API_KEY' }, 401);
}

function verifyToken(token: string, apiKey: string): boolean {
  try {
    // Try direct match first
    if (token === apiKey) return true;
    // Try AES-256-CBC decrypt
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
```

---

## STEP 2: Auth Routes — `apps/api/src/routes/auth.ts`

```
POST /api/auth/login   → Login with password, sets cookie
POST /api/setup        → One-time initial setup
POST /api/login        → Alias login
GET  /api/auth/status  → Verify auth
```

- Setup: encrypts password, saves to DB, sets cookie
- Login: decrypts stored password, compares, sets cookie
- Status: returns `{ success: true }` if authenticated

All use rate limiting: 5 req/min.

---

## STEP 3: Rate Limiter — `apps/api/src/middleware/rate-limiter.ts`

Simple in-memory rate limiter.

```typescript
const stores = new Map<string, Map<string, number[]>>();

export function createRateLimiter(maxRequests: number, windowMs: number) {
  return async (c: Context, next: Next) => {
    const ip = c.req.header('x-forwarded-for') || 'unknown';
    const key = `${c.req.path}:${ip}`;

    if (!stores.has(c.req.path)) stores.set(c.req.path, new Map());
    const store = stores.get(c.req.path)!;

    const now = Date.now();
    const timestamps = store.get(ip) || [];
    const recent = timestamps.filter(t => now - t < windowMs);

    if (recent.length >= maxRequests) {
      return c.json({ error: 'Too many requests. Slow down.' }, 429);
    }

    recent.push(now);
    store.set(ip, recent);
    return next();
  };
}

export const authLimiter = createRateLimiter(5, 60000);  // 5/min
export const generalLimiter = createRateLimiter(2000, 60000); // 2000/min
export const aiLimiter = createRateLimiter(4000, 60000); // 4000/min
```

---

## STEP 4: Wire Into API

Update `apps/api/src/index.ts`:
- Add `authMiddleware` as global middleware
- Add `generalLimiter` as global middleware
- Mount auth routes at `/api`
- Apply `authLimiter` to auth routes specifically

---

## FILE LIST

| # | File | New/Modify |
|---|------|-----------|
| 1 | `apps/api/src/middleware/auth.ts` | NEW |
| 2 | `apps/api/src/middleware/rate-limiter.ts` | NEW |
| 3 | `apps/api/src/routes/auth.ts` | NEW |
| 4 | `apps/api/src/index.ts` | MODIFY — auth + rate limiting |

---

## RULES
- ❌ NO `as any`
- ❌ NO TODO
- ✅ Passwords encrypted with AES-256-CBC
- ✅ Cookies HttpOnly, SameSite Strict
- ✅ Setup only works if no password exists yet
- ✅ Rate limiters in-memory, no Redis needed

## COMMIT

```bash
git add -A && git commit -m "M6: Auth + Login + Setup + Rate Limiting" && git push origin main
```
