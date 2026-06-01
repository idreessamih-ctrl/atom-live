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