# M4 START — Environment & Secrets Manager

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `main`
**GitHub Token:** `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`

---

## STEP 0: Pull Latest

```
git clone https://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@github.com/idreessamih-ctrl/atom-n8n.git /tmp/atom-build
cd /tmp/atom-build
git pull origin main
```

Read existing code to understand the current state:
1. `apps/api/src/index.ts` — Current routes
2. `apps/api/src/lib/db-init.ts` — The `project_secrets` and `system_settings` tables
3. `apps/api/src/routes/` — Existing route patterns to follow
4. `packages/shared/src/index.ts` — Shared types

---

## STEP 1: Secrets Manager — `apps/api/src/lib/secrets.ts`

AES-256-CBC encryption for `project_secrets` table.

### Encryption

Use Node.js `crypto` module (available in Bun):

```typescript
import crypto from 'crypto';

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;

// Get master key from env or generate one
function getMasterKey(): Buffer {
  const key = process.env.SECRETS_MASTER_KEY;
  if (!key) {
    // Generate a random 32-byte key on first run
    const newKey = crypto.randomBytes(32).toString('hex');
    // In production, this would be persisted. For dev, use a default.
    return crypto.createHash('sha256').update('atom-n8n-default-master-key').digest();
  }
  return crypto.createHash('sha256').update(key).digest();
}

export function encrypt(text: string): string {
  const key = getMasterKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decrypt(encryptedText: string): string {
  const key = getMasterKey();
  const parts = encryptedText.split(':');
  const iv = Buffer.from(parts[0]!, 'hex');
  const encrypted = parts[1]!;
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
```

### Repository Functions

```typescript
import { Pool } from 'pg';

export interface Secret {
  id: number;
  workspace_id: number;
  key_name: string;
  encrypted_value: string;  // stored encrypted in DB
  description: string | null;
  service_name: string | null;
  expiry: string | null;
  created_at: string;
}

export interface SecretListItem {
  id: number;
  workspace_id: number;
  key_name: string;
  description: string | null;
  service_name: string | null;
  expiry: string | null;
  created_at: string;
}

// List secrets for a workspace (names only, NO values returned)
export async function listSecrets(pool: Pool, workspaceId: number): Promise<SecretListItem[]> {
  const result = await pool.query(
    `SELECT id, workspace_id, key_name, description, service_name, expiry, created_at
     FROM project_secrets
     WHERE workspace_id = $1
     ORDER BY created_at DESC`,
    [workspaceId]
  );
  return result.rows.map(mapRowToSecretListItem);
}

// Create or update a secret (encrypts value before storage)
export async function upsertSecret(
  pool: Pool,
  workspaceId: number,
  keyName: string,
  value: string,
  description?: string,
  serviceName?: string,
  expiry?: string
): Promise<SecretListItem> {
  const encrypted = encrypt(value);
  const result = await pool.query(
    `INSERT INTO project_secrets (workspace_id, key_name, encrypted_value, description, service_name, expiry, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
     ON CONFLICT (workspace_id, key_name)
     DO UPDATE SET
       encrypted_value = EXCLUDED.encrypted_value,
       description = EXCLUDED.description,
       service_name = EXCLUDED.service_name,
       expiry = EXCLUDED.expiry
     RETURNING id, workspace_id, key_name, description, service_name, expiry, created_at`,
    [workspaceId, keyName, encrypted, description || null, serviceName || null, expiry || null]
  );
  return mapRowToSecretListItem(result.rows[0]);
}

// Delete a secret
export async function deleteSecret(pool: Pool, workspaceId: number, keyName: string): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM project_secrets WHERE workspace_id = $1 AND key_name = $2`,
    [workspaceId, keyName]
  );
  return (result.rowCount ?? 0) > 0;
}

// Get a secret value (decrypts)
export async function getSecretValue(pool: Pool, workspaceId: number, keyName: string): Promise<string | null> {
  const result = await pool.query(
    `SELECT encrypted_value FROM project_secrets WHERE workspace_id = $1 AND key_name = $2`,
    [workspaceId, keyName]
  );
  if (result.rows.length === 0) return null;
  return decrypt(result.rows[0].encrypted_value);
}

// Helper
function mapRowToSecretListItem(row: {
  id: number; workspace_id: number; key_name: string;
  description: string | null; service_name: string | null;
  expiry: Date | string | null; created_at: Date | string;
}): SecretListItem {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    key_name: row.key_name,
    description: row.description,
    service_name: row.service_name,
    expiry: row.expiry ? new Date(row.expiry).toISOString() : null,
    created_at: new Date(row.created_at).toISOString(),
  };
}
```

---

## STEP 2: Settings Manager — `apps/api/src/lib/settings.ts`

CRUD for `system_settings` key/value store.

```typescript
import { Pool } from 'pg';

export interface SystemSetting {
  key: string;
  value: string;
  updated_at: string;
}

// Get all settings
export async function getAllSettings(pool: Pool): Promise<SystemSetting[]> {
  const result = await pool.query(
    `SELECT key, value, updated_at FROM system_settings ORDER BY key`
  );
  return result.rows.map(row => ({
    key: row.key,
    value: row.value,
    updated_at: new Date(row.updated_at).toISOString(),
  }));
}

// Get a single setting by key
export async function getSetting(pool: Pool, key: string): Promise<SystemSetting | null> {
  const result = await pool.query(
    `SELECT key, value, updated_at FROM system_settings WHERE key = $1`,
    [key]
  );
  if (result.rows.length === 0) return null;
  return {
    key: result.rows[0].key,
    value: result.rows[0].value,
    updated_at: new Date(result.rows[0].updated_at).toISOString(),
  };
}

// Set/update a setting (upsert)
export async function setSetting(pool: Pool, key: string, value: string): Promise<SystemSetting> {
  const result = await pool.query(
    `INSERT INTO system_settings (key, value, updated_at)
     VALUES ($1, $2, CURRENT_TIMESTAMP)
     ON CONFLICT (key)
     DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
     RETURNING key, value, updated_at`,
    [key, value]
  );
  return {
    key: result.rows[0].key,
    value: result.rows[0].value,
    updated_at: new Date(result.rows[0].updated_at).toISOString(),
  };
}

// Delete a setting
export async function deleteSetting(pool: Pool, key: string): Promise<boolean> {
  const result = await pool.query(`DELETE FROM system_settings WHERE key = $1`, [key]);
  return (result.rowCount ?? 0) > 0;
}
```

---

## STEP 3: Secrets Routes — `apps/api/src/routes/secrets.ts`

```
GET    /api/secrets/:workspaceId          → list secrets (names only)
POST   /api/secrets/:workspaceId          → create/upsert secret (encrypts value)
DELETE /api/secrets/:workspaceId/:keyName → delete secret
```

POST body: `{ keyName: string, value: string, description?: string, serviceName?: string, expiry?: string }`

---

## STEP 4: Settings Routes — `apps/api/src/routes/settings.ts`

```
GET    /api/settings       → get all settings
PUT    /api/settings       → bulk update settings (body: { [key: string]: string })
DELETE /api/settings/:key  → delete a setting
```

---

## STEP 5: Webhook Route — `apps/api/src/routes/webhooks.ts`

```
POST /api/webhooks/github  → PUBLIC (no auth). Records latest commit hash from GitHub push payload.
```

Parse the GitHub webhook payload:
```json
{
  "ref": "refs/heads/main",
  "after": "abc123...",
  "repository": { "full_name": "idreessamih-ctrl/atom-n8n" }
}
```

Store `latest_commit` and `last_webhook_at` in `system_settings`.

Also add:
```
POST /api/deploy/trigger   → Redeploy endpoint. Restarts services via Docker or returns deploy instructions.
```

---

## STEP 6: Wire Into API

Update `apps/api/src/index.ts`:

```typescript
import { secretsRoutes } from './routes/secrets';
import { settingsRoutes } from './routes/settings';
import { webhookRoutes } from './routes/webhooks';

app.route('/api/secrets', secretsRoutes);
app.route('/api/settings', settingsRoutes);
app.route('/api/webhooks', webhookRoutes);

// Add deploy route
app.post('/api/deploy/trigger', async (c) => {
  return c.json({ 
    message: 'Deploy via docker compose up -d --build on Contabo VPS',
    services: ['api', 'web', 'postgres', 'n8n'],
    status: 'ready'
  });
});
```

---

## FILE LIST

| # | File | New/Modify |
|---|------|-----------|
| 1 | `apps/api/src/lib/secrets.ts` | NEW — AES-256-CBC encrypt/decrypt + CRUD |
| 2 | `apps/api/src/lib/settings.ts` | NEW — System settings CRUD |
| 3 | `apps/api/src/routes/secrets.ts` | NEW — Secrets API routes |
| 4 | `apps/api/src/routes/settings.ts` | NEW — Settings API routes |
| 5 | `apps/api/src/routes/webhooks.ts` | NEW — GitHub webhook + deploy |
| 6 | `apps/api/src/index.ts` | MODIFY — Mount new routes |
| 7 | `.env.example` | MODIFY — Add SECRETS_MASTER_KEY, GITHUB_WEBHOOK_SECRET |

---

## RULES (Non-Negotiable)

- ❌ NO `as any`
- ❌ NO TODO placeholders
- ❌ NO Prisma/ORM
- ✅ Secrets values are ALWAYS encrypted before DB storage
- ✅ Secrets listing NEVER returns decrypted values
- ✅ `ON CONFLICT DO UPDATE` for upserts (not DELETE+INSERT)
- ✅ Webhook routes are PUBLIC (no auth middleware)
- ✅ All DB queries are parameterized ($1, $2, ...)

---

## COMMIT & PUSH

```bash
cd /tmp/atom-build
git add -A
git commit -m "M4: Secrets Manager + System Settings + Deploy Webhooks"
git push origin main
```

**Hermes will validate M4 after push.**
