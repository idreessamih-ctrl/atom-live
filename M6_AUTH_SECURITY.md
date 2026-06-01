# M6 START — Auth, Login, API Keys & Rate Limiting

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `main`
**GitHub Token:** `ghp_Ew...qmQG`

---

## STEP 0: Pull Latest & Read Existing Code

```
git clone https://ghp_Ew...qmQG@github.com/idreessamih-ctrl/atom-n8n.git /tmp/atom-build
cd /tmp/atom-build && git pull origin main
```

Read these existing files. You MUST understand them before writing:
1. `apps/api/src/index.ts` — Current Hono app structure, route registration
2. `apps/api/src/lib/db-init.ts` — DB schema (check if users/api_keys tables exist)
3. `apps/api/src/lib/secrets.ts` — AES-256-CBC encryption (use encrypt/decrypt from here)
4. `packages/shared/src/types/llm.ts` — Shared types

---

## STEP 1: Auth Middleware — `apps/api/src/middleware/auth.ts`

IMPORTANT: Use Bun's built-in crypto. Do NOT import external crypto libraries.

Create an auth middleware for Hono that:

1. **Extracts API key** from:
   - `Authorization: Bearer <token>` header (priority)
   - `x-api-key` header (fallback)

2. **Validates the token** by:
   - Decrypting the API key using the same AES-256-CBC from `secrets.ts`
   - Looking up the decrypted key in the `api_keys` table
   - If valid, sets `c.set('userId', row.user_id)` and `c.set('apiKeyId', row.id)`
   - If invalid, returns 401 `{ error: 'Invalid or expired API key' }`

3. **Public path bypass**: Skip auth for these paths:
   - `/api/setup` (initial setup, no users exist yet)
   - `/api/auth/login` (login endpoint)
   - `/api/health` (health check)

4. **One-time setup token**: If no users exist in DB (`SELECT COUNT(*) FROM users = 0`), allow any request to `/api/setup` to create the first admin user.

Export: `authMiddleware` as default.

---

## STEP 2: Auth Routes — `apps/api/src/routes/auth.ts`

Create routes under `/api/auth` and `/api/setup`:

### POST /api/setup
- Creates first admin user (only works when users table is empty)
- Body: `{ username: string, password: string }`
- Hash password with Bun.password.hash()
- Insert into `users` table
- Generate first API key, insert into `api_keys`
- Return: `{ user: { id, username }, apiKey: string }` (show raw key ONCE)

### POST /api/auth/login
- Body: `{ username: string, password: string }`
- Find user by username, verify with Bun.password.verify()
- On success: generate and return API key
- Return: `{ token: string, user: { id, username } }`

### GET /api/auth/status
- Requires auth middleware
- Returns: `{ authenticated: true, userId: string }`

Use Bun.password (built-in). Do NOT import bcrypt or any external hashing lib.

---

## STEP 3: Rate Limiter — `apps/api/src/middleware/rate-limiter.ts`

Create a simple in-memory rate limiter middleware factory:

```typescript
export function rateLimiter(windowMs: number, maxRequests: number)
```

Implementation:
- Store request counts in a `Map<string, { count: number, resetAt: number }>`
- Key by IP address (`c.req.header('x-forwarded-for') || 'unknown'`)
- If count exceeds max in the window, return 429 with `Retry-After` header
- Auto-cleanup entries older than windowMs

Apply these tiers in index.ts:
- `/api/auth/*` — 5 requests per minute
- `/api/setup` — 3 requests per minute
- AI endpoints (`/api/llm/*`) — 30 requests per minute
- Everything else — 100 requests per minute

---

## STEP 4: Wire Everything — update `apps/api/src/index.ts`

Update the Hono app to:
1. Import and apply `authMiddleware` globally (before routes)
2. Import and apply `rateLimiter` with appropriate tiers per route group
3. Import and mount `authRoutes` under `/api`
4. Import and mount `setupRoutes` (POST /api/setup)

---

## STEP 5: DB Schema — update `apps/api/src/lib/db-init.ts`

Add these tables if they don't exist:

```sql
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  key_hash VARCHAR(255) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_used_at TIMESTAMPTZ
);
```

---

## STEP 6: Update .env.example

Add:
```
AUTH_ENABLED=true
JWT_SECRET=change-me-in-production
```

---

## RULES (same as always)
- **NO `as any`** — ever
- **NO DROP TABLE** — only CREATE IF NOT EXISTS
- **NO Prisma** — direct pg queries only
- **NO placeholder TODOs** — every function must be complete
- **Bun built-ins only** — Bun.password, Bun.Crypto, etc.
- Run `bun run check` (if exists) or `tsc --noEmit` to verify before committing

---

## DELIVERABLES (6 files)
1. `apps/api/src/middleware/auth.ts` — Auth middleware
2. `apps/api/src/routes/auth.ts` — Setup + Login + Status routes
3. `apps/api/src/middleware/rate-limiter.ts` — Rate limiter middleware
4. `apps/api/src/index.ts` — Updated wiring
5. `apps/api/src/lib/db-init.ts` — Updated with users + api_keys tables
6. `.env.example` — Updated with auth vars

Expected: ~150-200 lines total across all files.
