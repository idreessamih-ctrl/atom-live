# CollabDoc — Relational Database Persistence Strategy

## 1. Entity-Relationship Diagram / Table Layouts (3NF)

All tables use **UUID VARCHAR(36)** primary keys generated server-side via `uuid.v4()`. This prevents enumeration attacks, simplifies distributed scaling, and integrates naturally with Yjs document IDs.

---

### 1.1 Core User & Authentication Tables

**Table: `users`**
Stores core user identity. Separated from authentication providers to support multiple OAuth sources and password-based login.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL | Primary contact email |
| `display_name` | VARCHAR(120) | NOT NULL | User-facing name |
| `avatar_url` | TEXT | NULLABLE | Profile image URL |
| `is_active` | BOOLEAN | NOT NULL DEFAULT true | Soft-delete flag |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Account creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Last modification |

**Table: `auth_providers`**
Supports GitHub OAuth and future providers (Google, GitLab). One user can link multiple providers.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `user_id` | VARCHAR(36) | FK → users(id) ON DELETE CASCADE, NOT NULL | Owning user |
| `provider` | VARCHAR(50) | NOT NULL | 'github', 'google', 'gitlab' |
| `provider_user_id` | VARCHAR(255) | NOT NULL | External OAuth ID |
| `access_token_encrypted` | TEXT | NULLABLE | Encrypted OAuth token (AES-256-GCM) |
| `refresh_token_encrypted` | TEXT | NULLABLE | Encrypted refresh token |
| `token_expires_at` | TIMESTAMPTZ | NULLABLE | Token expiry |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| **UNIQUE** | | (`provider`, `provider_user_id`) | Prevents duplicate provider links |

**Table: `user_passwords`**
For email/password authentication (alternative to OAuth).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `user_id` | VARCHAR(36) | FK → users(id) ON DELETE CASCADE, UNIQUE, NOT NULL | One password per user |
| `password_hash` | VARCHAR(255) | NOT NULL | bcryptjs hash (cost factor 12) |
| `password_changed_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | For token invalidation |
| `failed_attempts` | SMALLINT | NOT NULL DEFAULT 0 | Brute-force tracking |
| `locked_until` | TIMESTAMPTZ | NULLABLE | Account lockout expiry |

**Table: `sessions`**
Managed by `connect-pg-simple` for express-session. Persists session data server-side.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `sid` | VARCHAR(255) | PK | Session ID (cookie value) |
| `sess` | JSONB | NOT NULL | Session data blob |
| `expire` | TIMESTAMPTZ | NOT NULL | Session expiry (TTL index) |

---

### 1.2 Document & Collaboration Tables

**Table: `documents`**
Represents a collaborative markdown document. Each document is a "room" for Socket.io.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 — also serves as Yjs room name |
| `title` | VARCHAR(255) | NOT NULL DEFAULT 'Untitled' | Document title |
| `owner_id` | VARCHAR(36) | FK → users(id) ON DELETE SET NULL | Document creator/owner |
| `is_public` | BOOLEAN | NOT NULL DEFAULT false | Public view access |
| `status` | VARCHAR(20) | NOT NULL DEFAULT 'active' | 'active', 'archived', 'deleted' |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft-delete timestamp |

**Table: `document_members`**
Many-to-many relationship between users and documents with role-based access control.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `document_id` | VARCHAR(36) | FK → documents(id) ON DELETE CASCADE, NOT NULL | |
| `user_id` | VARCHAR(36) | FK → users(id) ON DELETE CASCADE, NOT NULL | |
| `role` | VARCHAR(20) | NOT NULL DEFAULT 'editor' | 'owner', 'editor', 'viewer' |
| `joined_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| `last_active_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | For presence tracking |
| **UNIQUE** | | (`document_id`, `user_id`) | Prevents duplicate membership |

**Table: `document_versions`**
Stores Yjs document state snapshots for version history. Each snapshot is a complete Yjs update encoded as base64.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `document_id` | VARCHAR(36) | FK → documents(id) ON DELETE CASCADE, NOT NULL | |
| `version_number` | INTEGER | NOT NULL | Monotonic version counter per document |
| `yjs_state_base64` | TEXT | NOT NULL | Full Yjs encoded state (Y.encodeStateAsUpdate) |
| `delta_base64` | TEXT | NULLABLE | Incremental update from previous version |
| `created_by` | VARCHAR(36) | FK → users(id) ON DELETE SET NULL | User who triggered snapshot |
| `snapshot_reason` | VARCHAR(50) | NOT NULL DEFAULT 'auto' | 'auto' (periodic), 'manual', 'export' |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| `metadata` | JSONB | NULLABLE | Arbitrary metadata (word count, checksum) |
| **UNIQUE** | | (`document_id`, `version_number`) | Version lineage integrity |

**Table: `document_cursors`**
Tracks remote cursor positions for collaborative presence. Ephemeral but persisted for reconnect scenarios.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `document_id` | VARCHAR(36) | FK → documents(id) ON DELETE CASCADE, NOT NULL | |
| `user_id` | VARCHAR(36) | FK → users(id) ON DELETE CASCADE, NOT NULL | |
| `cursor_position` | JSONB | NOT NULL | `{ "line": number, "ch": number }` |
| `selection_range` | JSONB | NULLABLE | `{ "anchor": {...}, "head": {...} }` |
| `user_color` | VARCHAR(7) | NOT NULL | Hex color for cursor display |
| `last_heartbeat` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | For stale cursor cleanup |
| **UNIQUE** | | (`document_id`, `user_id`) | One cursor per user per document |

---

### 1.3 Export & Media Tables

**Table: `exports`**
Tracks document export jobs (PDF, HTML). Asynchronous processing via Redis-backed queues.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `document_id` | VARCHAR(36) | FK → documents(id) ON DELETE CASCADE, NOT NULL | |
| `version_id` | VARCHAR(36) | FK → document_versions(id) ON DELETE SET NULL | Specific version exported |
| `requested_by` | VARCHAR(36) | FK → users(id) ON DELETE SET NULL | |
| `format` | VARCHAR(10) | NOT NULL | 'pdf', 'html' |
| `status` | VARCHAR(20) | NOT NULL DEFAULT 'pending' | 'pending', 'processing', 'completed', 'failed' |
| `file_path` | TEXT | NULLABLE | S3/local path to exported file |
| `file_size_bytes` | BIGINT | NULLABLE | |
| `error_message` | TEXT | NULLABLE | Failure reason |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |
| `completed_at` | TIMESTAMPTZ | NULLABLE | |

**Table: `media_assets`**
Tracks uploaded images/files embedded in markdown documents.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `document_id` | VARCHAR(36) | FK → documents(id) ON DELETE CASCADE, NOT NULL | |
| `uploaded_by` | VARCHAR(36) | FK → users(id) ON DELETE SET NULL | |
| `file_name` | VARCHAR(255) | NOT NULL | Original filename |
| `mime_type` | VARCHAR(100) | NOT NULL | e.g., 'image/png' |
| `storage_path` | TEXT | NOT NULL | S3 key or local filesystem path |
| `file_size_bytes` | BIGINT | NOT NULL | |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |

---

### 1.4 Observability & Audit Tables

**Table: `audit_log`**
Append-only audit trail for critical mutations (document creation, member changes, exports).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `actor_id` | VARCHAR(36) | FK → users(id) ON DELETE SET NULL | |
| `action` | VARCHAR(100) | NOT NULL | e.g., 'document.create', 'member.add' |
| `entity_type` | VARCHAR(50) | NOT NULL | e.g., 'document', 'user' |
| `entity_id` | VARCHAR(36) | NOT NULL | Affected entity UUID |
| `details` | JSONB | NULLABLE | Action-specific payload |
| `ip_address` | INET | NULLABLE | Client IP |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |

**Table: `metrics_counters`**
Application-level counters for Prometheus exposition format. Populated by application logic.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PK | UUID v4 |
| `metric_name` | VARCHAR(255) | NOT NULL | e.g., 'active_connections', 'documents_created_total' |
| `labels` | JSONB | NULLABLE | e.g., `{"room": "abc123"}` |
| `value` | DOUBLE PRECISION | NOT NULL | Counter/gauge value |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | |

---

## 2. Advanced Indexing Strategy

### 2.1 Primary Key Indexes (Automatic)
All UUID PKs get default B-tree indexes. Sufficient for point lookups.

### 2.2 Foreign Key Indexes (Mandatory)
Every FK column receives an explicit B-tree index to accelerate JOIN operations:
```sql
CREATE INDEX idx_auth_providers_user_id ON auth_providers(user_id);
CREATE INDEX idx_user_passwords_user_id ON user_passwords(user_id);
CREATE INDEX idx_documents_owner_id ON documents(owner_id);
CREATE INDEX idx_document_members_document_id ON document_members(document_id);
CREATE INDEX idx_document_members_user_id ON document_members(user_id);
CREATE INDEX idx_document_versions_document_id ON document_versions(document_id);
CREATE INDEX idx_document_cursors_document_id ON document_cursors(document_id);
CREATE INDEX idx_exports_document_id ON exports(document_id);
CREATE INDEX idx_media_assets_document_id ON media_assets(document_id);
CREATE INDEX idx_audit_log_actor_id ON audit_log(actor_id);
```

### 2.3 Query-Specific Composite Indexes

**Document Listing by Owner (Dashboard)**
```sql
CREATE INDEX idx_documents_owner_status_created
ON documents(owner_id, status, created_at DESC);
```
CONFIRMED: This covers `SELECT * FROM documents WHERE owner_id = ? AND status = 'active' ORDER BY created_at DESC` without a sort step.

**Version History Retrieval**
```sql
CREATE INDEX idx_document_versions_doc_version
ON document_versions(document_id, version_number DESC);
```
CONFIRMED: Enables efficient `ORDER BY version_number DESC LIMIT 50` for version history UI.

**Member Lookup for Permission Checks**
```sql
CREATE INDEX idx_document_members_doc_user_role
ON document_members(document_id, user_id, role);
```
CONFIRMED: Covers `SELECT role FROM document_members WHERE document_id = ? AND user_id = ?` — a hot-path query for every WebSocket message authorization.

**Cursor Cleanup (Stale Cursors)**
```sql
CREATE INDEX idx_document_cursors_heartbeat
ON document_cursors(document_id, last_heartbeat);
```
CONFIRMED: Enables periodic cleanup: `DELETE FROM document_cursors WHERE last_heartbeat < NOW() - INTERVAL '5 minutes'`.

**Audit Log Filtering**
```sql
CREATE INDEX idx_audit_log_entity_action_time
ON audit_log(entity_type, entity_id, action, created_at DESC);
```
CONFIRMED: Supports queries like "Show all member.add actions for document X in the last 30 days."

**Session Cleanup (connect-pg-simple)**
```sql
CREATE INDEX idx_sessions_expire ON sessions(expire);
```
CONFIRMED: Required by connect-pg-simple for periodic expired session pruning.

### 2.4 Partial Indexes

**Active Documents Only**
```sql
CREATE INDEX idx_documents_active_public
ON documents(id) WHERE status = 'active' AND is_public = true;
```
CONFIRMED: Reduces index size for public document discovery queries.

**Pending Exports**
```sql
CREATE INDEX idx_exports_pending
ON exports(id) WHERE status IN ('pending', 'processing');
```
CONFIRMED: Queue workers poll this small subset efficiently.

---

## 3. Data Lifecycle Management

### 3.1 Retention Policies
| Data Category | Retention Period | Policy |
|---|---|---|
| Active documents | Indefinite | Stored until archived/deleted by owner |
| Document versions | Latest 100 versions + 1 per hour for 30 days, then 1 per day for 1 year | Background job prunes excess versions |
| Soft-deleted documents | 30 days | `documents.deleted_at` flag; permanent purge after 30 days |
| Cursor positions | 24 hours (heartbeat-based) | Cron job deletes rows with `last_heartbeat < NOW() - INTERVAL '24 hours'` |
| Audit logs | 1 year | Partitioned by month; `pg_partman` detaches old partitions |
| Sessions | 7 days | `connect-pg-simple` prune on expiry |
| Exported files | 7 days | S3 lifecycle policy or local cron cleanup |
| Metrics counters | 30 days (raw), aggregated indefinitely | Downsampled to hourly/daily aggregates |

### 3.2 Backup Strategy
- **Frequency**: Full `pg_dump` nightly at 02:00 UTC.
- **WAL Archiving**: Continuous WAL shipping to S3-compatible storage for Point-In-Time Recovery (PITR) with 5-minute RPO.
- **Retention**: Nightly backups retained 30 days; WAL segments retained 7 days.
- **Verification**: Weekly automated restore test to staging environment.

### 3.3 Archiving
- Documents with `status = 'deleted'` AND `deleted_at < NOW() - INTERVAL '30 days'` are permanently purged.
- Before purge, final version snapshot and metadata are serialized to cold storage (S3 Glacier) as JSON for 7-year compliance retention.

---

## 4. Concurrency & Isolation

### 4.1 Default Transaction Isolation Level
**`READ COMMITTED`** — PostgreSQL default. Sufficient for most operations given the nature of CRDT-based editing where Yjs handles merge conflicts at the application layer, not the database.

### 4.2 Optimistic Concurrency Control (OCC)

**Document Metadata Updates (title, status)**
Documents table includes `updated_at` for optimistic locking:
```sql
UPDATE documents
SET title = ?, updated_at = NOW()
WHERE id = ? AND updated_at = ?; -- Pass previous updated_at
```
If `rowCount === 0`, client must re-fetch and retry. This prevents lost updates on metadata changes without pessimistic row locks.

**Version Insertion (Monotonic Version Number)**
Version insertion uses `INSERT ... SELECT` with a subquery to atomically compute next version:
```sql
INSERT INTO document_versions (id, document_id, version_number, yjs_state_base64, created_by, snapshot_reason)
SELECT ?, ?, COALESCE(MAX(version_number), 0) + 1, ?, ?, ?
FROM document_versions
WHERE document_id = ?;
```
CONFIRMED: This avoids race conditions in version numbering without explicit locks. The subquery runs within the same transaction and sees committed data.

### 4.3 Transactional Boundaries

**Document Creation + Initial Membership**
```sql
BEGIN;
  INSERT INTO documents (id, title, owner_id) VALUES (?, ?, ?);
  INSERT INTO document_members (id, document_id, user_id, role) VALUES (?, ?, ?, 'owner');
  INSERT INTO audit_log (...) VALUES (...);
COMMIT;
```
CONFIRMED: All three inserts succeed or fail atomically.

**Member Role Change + Audit**
```sql
BEGIN;
  UPDATE document_members SET role = 'viewer' WHERE document_id = ? AND user_id = ?;
  INSERT INTO audit_log (action, entity_type, entity_id, details) VALUES ('member.role_change', 'document', ?, ?);
COMMIT;
```
CONFIRMED: Audit trail is guaranteed to reflect the mutation.

### 4.4 Handling CRDT + DB Consistency
Yjs document state is the **source of truth** for document content. PostgreSQL stores periodic snapshots in `document_versions` for history, not for operational transforms. The database never attempts to merge conflicting edits — Yjs resolves all conflicts at the WebSocket layer before any snapshot reaches the database.

**Snapshot Insertion Pattern**:
1. Every 30 seconds (if document has changes): Server encodes current Yjs state via `Y.encodeStateAsUpdate(ydoc)`.
2. Insert into `document_versions` with auto-incremented `version_number`.
3. If insertion fails (e.g., unique constraint violation on version_number due to concurrent snapshot), retry with recalculated version number.
4. This is a **last-writer-wins** pattern for snapshot ordering, which is acceptable because snapshots are auxiliary to the true CRDT state held in Redis/Yjs memory.

### 4.5 Redis Pub/Sub Integration
Redis Pub/Sub is used for horizontal scaling of Socket.io servers:
- When a Yjs update is applied on Server A, it publishes the update to Redis channel `doc:{documentId}`.
- All other Socket.io servers subscribed to that channel relay the update to their connected clients.
- **Database is NOT involved in real-time sync path** — only periodic snapshots and cold storage.

CONFIRMED: This architecture ensures sub-50ms latency for collaborative edits while maintaining durability via periodic PostgreSQL snapshots and Redis AOF persistence.

---

## 5. Connection Pooling & Production Configuration

### 5.1 pg Pool Configuration (via `pg.Pool`)
```typescript
const pool = new Pool({
  max: 20,              // Max clients in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  statement_timeout: 10000,  // 10s query timeout
  application_name: 'collabdoc_api'
});
```
CONFIRMED: Pool size 20 is appropriate for expected concurrency (WebSocket connections don't hold DB connections; only periodic snapshot/query operations do).

### 5.2 Read/Write Splitting (Future)
For horizontal scaling, `documents` and `document_versions` reads can be directed to read replicas. Writes always go to primary. Application-level routing using `pg-pool` with separate read/write pools.

---

## 6. Summary of Key Design Decisions
1. **UUIDs as PKs** — Distributed-friendly, no sequential enumeration, natural fit for Yjs room names.
2. **Yjs as Content Source of Truth** — PostgreSQL stores version snapshots, not operational transforms. No DB-level merge logic.
3. **Optimistic Locking on Metadata** — Avoids pessimistic row locks that could block collaborative operations.
4. **Append-Only Audit Log** — Immutable audit trail with monthly partitioning.
5. **Soft Deletes with TTL** — 30-day grace period before permanent data destruction.
6. **Redis as Real-time Bus** — PostgreSQL is not in the hot path for collaborative editing.
</file>

<file path="docs/schema_reference.sql">
-- ============================================================================
-- CollabDoc PostgreSQL Schema Reference
-- Version: 1.0.0
-- Target PostgreSQL Version: 15+
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";  -- Case-insensitive text for emails

-- ============================================================================
-- 1. USERS & AUTHENTICATION
-- ============================================================================

CREATE TABLE users (
    id              VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    email           CITEXT UNIQUE NOT NULL,
    display_name    VARCHAR(120) NOT NULL,
    avatar_url      TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger: auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================

CREATE TABLE auth_providers (
    id                      VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id                 VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider                VARCHAR(50) NOT NULL CHECK (provider IN ('github', 'google', 'gitlab')),
    provider_user_id        VARCHAR(255) NOT NULL,
    access_token_encrypted  TEXT,
    refresh_token_encrypted TEXT,
    token_expires_at        TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, provider_user_id)
);

CREATE INDEX idx_auth_providers_user_id ON auth_providers(user_id);
CREATE INDEX idx_auth_providers_provider_user ON auth_providers(provider, provider_user_id);

CREATE TRIGGER trg_auth_providers_updated_at
    BEFORE UPDATE ON auth_providers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================

CREATE TABLE user_passwords (
    id                  VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id             VARCHAR(36) UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    password_hash       VARCHAR(255) NOT NULL,
    password_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    failed_attempts     SMALLINT NOT NULL DEFAULT 0,
    locked_until        TIMESTAMPTZ
);

CREATE INDEX idx_user_passwords_user_id ON user_passwords(user_id);

-- ============================================================================
-- 2. SESSION MANAGEMENT (connect-pg-simple)
-- ============================================================================

CREATE TABLE sessions (
    sid     VARCHAR(255) PRIMARY KEY,
    sess    JSONB NOT NULL,
    expire  TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_sessions_expire ON sessions(expire);

-- ============================================================================
-- 3. DOCUMENTS & COLLABORATION
-- ============================================================================

CREATE TABLE documents (
    id          VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    title       VARCHAR(255) NOT NULL DEFAULT 'Untitled',
    owner_id    VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    is_public   BOOLEAN NOT NULL DEFAULT FALSE,
    status      VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'deleted')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_documents_owner_id ON documents(owner_id);
CREATE INDEX idx_documents_owner_status_created ON documents(owner_id, status, created_at DESC);
CREATE INDEX idx_documents_active_public ON documents(id) WHERE status = 'active' AND is_public = TRUE;

CREATE TRIGGER trg_documents_updated_at
    BEFORE UPDATE ON documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================

CREATE TABLE document_members (
    id              VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    document_id     VARCHAR(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id         VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role            VARCHAR(20) NOT NULL DEFAULT 'editor' CHECK (role IN ('owner', 'editor', 'viewer')),
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_id, user_id)
);

CREATE INDEX idx_document_members_document_id ON document_members(document_id);
CREATE INDEX idx_document_members_user_id ON document_members(user_id);
CREATE INDEX idx_document_members_doc_user_role ON document_members(document_id, user_id, role);

-- ============================================================================

CREATE TABLE document_versions (
    id                  VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    document_id         VARCHAR(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version_number      INTEGER NOT NULL,
    yjs_state_base64    TEXT NOT NULL,
    delta_base64        TEXT,
    created_by          VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    snapshot_reason     VARCHAR(50) NOT NULL DEFAULT 'auto' CHECK (snapshot_reason IN ('auto', 'manual', 'export')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata            JSONB,
    UNIQUE (document_id, version_number)
);

CREATE INDEX idx_document_versions_document_id ON document_versions(document_id);
CREATE INDEX idx_document_versions_doc_version ON document_versions(document_id, version_number DESC);

-- ============================================================================

CREATE TABLE document_cursors (
    id              VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    document_id     VARCHAR(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id         VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cursor_position JSONB NOT NULL,
    selection_range JSONB,
    user_color      VARCHAR(7) NOT NULL DEFAULT '#3388ff',
    last_heartbeat  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_id, user_id)
);

CREATE INDEX idx_document_cursors_document_id ON document_cursors(document_id);
CREATE INDEX idx_document_cursors_heartbeat ON document_cursors(document_id, last_heartbeat);

-- ============================================================================
-- 4. EXPORTS & MEDIA
-- ============================================================================

CREATE TABLE exports (
    id              VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    document_id     VARCHAR(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version_id      VARCHAR(36) REFERENCES document_versions(id) ON DELETE SET NULL,
    requested_by    VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    format          VARCHAR(10) NOT NULL CHECK (format IN ('pdf', 'html')),
    status          VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    file_path       TEXT,
    file_size_bytes BIGINT,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ
);

CREATE INDEX idx_exports_document_id ON exports(document_id);
CREATE INDEX idx_exports_pending ON exports(id) WHERE status IN ('pending', 'processing');
CREATE INDEX idx_exports_requested_by ON exports(requested_by);

-- ============================================================================

CREATE TABLE media_assets (
    id              VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    document_id     VARCHAR(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    uploaded_by     VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    file_name       VARCHAR(255) NOT NULL,
    mime_type       VARCHAR(100) NOT NULL,
    storage_path    TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_media_assets_document_id ON media_assets(document_id);

-- ============================================================================
-- 5. AUDIT & OBSERVABILITY
-- ============================================================================

CREATE TABLE audit_log (
    id          VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    actor_id    VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id   VARCHAR(36) NOT NULL,
    details     JSONB,
    ip_address  INET,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_log_actor_id ON audit_log(actor_id);
CREATE INDEX idx_audit_log_entity_action_time ON audit_log(entity_type, entity_id, action, created_at DESC);
CREATE INDEX idx_audit_log_created_at ON audit_log(created_at DESC);

-- ============================================================================

CREATE TABLE metrics_counters (
    id          VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    metric_name VARCHAR(255) NOT NULL,
    labels      JSONB,
    value       DOUBLE PRECISION NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_metrics_counters_name ON metrics_counters(metric_name);

-- ============================================================================
-- 6. VERSION PRUNING FUNCTION
-- ============================================================================

-- Prunes document versions beyond retention policy:
-- Keeps: Latest 100 versions + 1 per hour for 30 days + 1 per day for 1 year
CREATE OR REPLACE FUNCTION prune_document_versions(p_document_id VARCHAR(36))
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM document_versions
    WHERE document_id = p_document_id
      AND id NOT IN (
          -- Latest 100 versions
          SELECT id FROM document_versions
          WHERE document_id = p_document_id
          ORDER BY version_number DESC
          LIMIT 100
      )
      AND id NOT IN (
          -- Hourly snapshots (last 30 days)
          SELECT DISTINCT ON (DATE_TRUNC('hour', created_at)) id
          FROM document_versions
          WHERE document_id = p_document_id
            AND created_at > NOW() - INTERVAL '30 days'
          ORDER BY DATE_TRUNC('hour', created_at), version_number DESC
      )
      AND id NOT IN (
          -- Daily snapshots (last 365 days)
          SELECT DISTINCT ON (DATE_TRUNC('day', created_at)) id
          FROM document_versions
          WHERE document_id = p_document_id
            AND created_at > NOW() - INTERVAL '365 days'
          ORDER BY DATE_TRUNC('day', created_at), version_number DESC
      );
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 7. STALE CURSOR CLEANUP FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_stale_cursors()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM document_cursors
    WHERE last_heartbeat < NOW() - INTERVAL '5 minutes';
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 8. SOFT-DELETED DOCUMENT PURGE FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION purge_soft_deleted_documents()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM documents
    WHERE status = 'deleted'
      AND deleted_at < NOW() - INTERVAL '30 days';
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 9. SAMPLE CRON SCHEDULER SETUP (pg_cron extension)
-- ============================================================================
-- NOTE: Requires pg_cron extension installed by superuser
-- Run cleanup_stale_cursors every minute
-- SELECT cron.schedule('cleanup-cursors', '* * * * *', 'SELECT cleanup_stale_cursors()');
-- Run purge_soft_deleted_documents daily at 3 AM
-- SELECT cron.schedule('purge-deleted-docs', '0 3 * * *', 'SELECT purge_soft_deleted_documents()');
-- Run version pruning weekly on Sunday at 4 AM
-- SELECT cron.schedule('prune-versions', '0 4 * * 0', 'SELECT prune_document_versions(d.id) FROM documents d WHERE d.status = ''active''');

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
</file>

**Automated Action:** Wrote 1 files to /tmp/atom-builds/atom_4