-- ============================================================
-- Task Planner API - PostgreSQL DDL Schema
-- Target: PostgreSQL 15+
-- ============================================================

-- Enable UUID generation if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABLES
-- ============================================================

-- Users table
CREATE TABLE users (
    user_id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    CONSTRAINT uq_users_email UNIQUE (email)
);

-- Projects table
CREATE TABLE projects (
    project_id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    CONSTRAINT fk_projects_owner FOREIGN KEY (owner_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    CONSTRAINT chk_project_status CHECK (status IN ('active', 'archived', 'completed'))
);

-- Project members junction table
CREATE TABLE project_members (
    membership_id VARCHAR(36) PRIMARY KEY,
    project_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_pm_project FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE,
    CONSTRAINT fk_pm_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT uq_pm_project_user UNIQUE (project_id, user_id),
    CONSTRAINT chk_pm_role CHECK (role IN ('owner', 'admin', 'member', 'viewer'))
);

-- Tasks table (core entity)
CREATE TABLE tasks (
    task_id VARCHAR(36) PRIMARY KEY,
    project_id VARCHAR(36) NOT NULL,
    assignee_id VARCHAR(36) DEFAULT NULL,
    parent_task_id VARCHAR(36) DEFAULT NULL,
    title VARCHAR(300) NOT NULL,
    description TEXT DEFAULT NULL,
    priority VARCHAR(10) NOT NULL DEFAULT 'medium',
    status VARCHAR(20) NOT NULL DEFAULT 'todo',
    due_date TIMESTAMPTZ DEFAULT NULL,
    estimated_hours NUMERIC(6,2) DEFAULT NULL,
    actual_hours NUMERIC(6,2) DEFAULT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    CONSTRAINT fk_tasks_project FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE,
    CONSTRAINT fk_tasks_assignee FOREIGN KEY (assignee_id) REFERENCES users(user_id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_parent FOREIGN KEY (parent_task_id) REFERENCES tasks(task_id) ON DELETE SET NULL,
    CONSTRAINT chk_task_priority CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    CONSTRAINT chk_task_status CHECK (status IN ('todo', 'in_progress', 'review', 'done')),
    CONSTRAINT chk_task_hours CHECK (estimated_hours IS NULL OR estimated_hours >= 0),
    CONSTRAINT chk_task_actual_hours CHECK (actual_hours IS NULL OR actual_hours >= 0)
);

-- Task dependencies
CREATE TABLE task_dependencies (
    dependency_id VARCHAR(36) PRIMARY KEY,
    task_id VARCHAR(36) NOT NULL,
    depends_on_task_id VARCHAR(36) NOT NULL,
    dependency_type VARCHAR(20) NOT NULL DEFAULT 'finish_to_start',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_td_task FOREIGN KEY (task_id) REFERENCES tasks(task_id) ON DELETE CASCADE,
    CONSTRAINT fk_td_depends_on FOREIGN KEY (depends_on_task_id) REFERENCES tasks(task_id) ON DELETE CASCADE,
    CONSTRAINT uq_td_task_depends UNIQUE (task_id, depends_on_task_id),
    CONSTRAINT chk_td_no_self_ref CHECK (task_id <> depends_on_task_id),
    CONSTRAINT chk_td_type CHECK (dependency_type IN ('finish_to_start', 'start_to_start', 'finish_to_finish'))
);

-- Comments on tasks
CREATE TABLE comments (
    comment_id VARCHAR(36) PRIMARY KEY,
    task_id VARCHAR(36) NOT NULL,
    author_id VARCHAR(36) NOT NULL,
    content TEXT NOT NULL,
    edited_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    CONSTRAINT fk_comments_task FOREIGN KEY (task_id) REFERENCES tasks(task_id) ON DELETE CASCADE,
    CONSTRAINT fk_comments_author FOREIGN KEY (author_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- Tags (scoped to project)
CREATE TABLE tags (
    tag_id VARCHAR(36) PRIMARY KEY,
    project_id VARCHAR(36) NOT NULL,
    name VARCHAR(50) NOT NULL,
    color VARCHAR(7) NOT NULL DEFAULT '#3498db',
    CONSTRAINT fk_tags_project FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE,
    CONSTRAINT uq_tags_project_name UNIQUE (project_id, name)
);

-- Task-Tag junction
CREATE TABLE task_tags (
    task_tag_id VARCHAR(36) PRIMARY KEY,
    task_id VARCHAR(36) NOT NULL,
    tag_id VARCHAR(36) NOT NULL,
    CONSTRAINT fk_tt_task FOREIGN KEY (task_id) REFERENCES tasks(task_id) ON DELETE CASCADE,
    CONSTRAINT fk_tt_tag FOREIGN KEY (tag_id) REFERENCES tags(tag_id) ON DELETE CASCADE,
    CONSTRAINT uq_tt_task_tag UNIQUE (task_id, tag_id)
);

-- Audit log for task changes
CREATE TABLE task_audit_log (
    log_id VARCHAR(36) PRIMARY KEY,
    task_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    action VARCHAR(50) NOT NULL,
    old_value JSONB DEFAULT NULL,
    new_value JSONB DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_audit_task FOREIGN KEY (task_id) REFERENCES tasks(task_id) ON DELETE CASCADE,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- Refresh tokens for JWT auth
CREATE TABLE refresh_tokens (
    token_id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================================
-- INDEXES
-- ============================================================

-- Foreign key indexes
CREATE INDEX idx_projects_owner_id ON projects(owner_id);
CREATE INDEX idx_project_members_project_id ON project_members(project_id);
CREATE INDEX idx_project_members_user_id ON project_members(user_id);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_tasks_parent_task_id ON tasks(parent_task_id);
CREATE INDEX idx_task_dependencies_task_id ON task_dependencies(task_id);
CREATE INDEX idx_task_dependencies_depends_on ON task_dependencies(depends_on_task_id);
CREATE INDEX idx_comments_task_id ON comments(task_id);
CREATE INDEX idx_comments_author_id ON comments(author_id);
CREATE INDEX idx_tags_project_id ON tags(project_id);
CREATE INDEX idx_task_tags_task_id ON task_tags(task_id);
CREATE INDEX idx_task_tags_tag_id ON task_tags(tag_id);
CREATE INDEX idx_task_audit_log_task_id ON task_audit_log(task_id);
CREATE INDEX idx_task_audit_log_user_id ON task_audit_log(user_id);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- Composite indexes for common query patterns
CREATE INDEX idx_tasks_project_status_position ON tasks(project_id, status, position);
CREATE INDEX idx_tasks_assignee_status ON tasks(assignee_id, status);
CREATE INDEX idx_tasks_project_due_date ON tasks(project_id, due_date);
CREATE INDEX idx_audit_log_task_created ON task_audit_log(task_id, created_at DESC);
CREATE INDEX idx_comments_task_created ON comments(task_id, created_at DESC);
CREATE INDEX idx_project_members_user_role ON project_members(user_id, role);

-- Partial indexes for active records
CREATE INDEX idx_tasks_active ON tasks(task_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_active ON projects(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_refresh_tokens_valid ON refresh_tokens(token_id) WHERE revoked = FALSE AND expires_at > NOW();

-- Full-text search index on tasks
CREATE INDEX idx_tasks_fts ON tasks USING gin(to_tsvector('english', title || ' ' || COALESCE(description, '')));

-- ============================================================
-- TRIGGER: Auto-update updated_at on row modification
-- ============================================================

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

CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_tasks_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- FUNCTION: Validate task dependency cycle (prevents circular deps)
-- ============================================================

CREATE OR REPLACE FUNCTION check_task_dependency_cycle()
RETURNS TRIGGER AS $$
DECLARE
    v_depth INTEGER := 0;
    v_current_id VARCHAR(36);
BEGIN
    -- Prevent immediate self-reference (already handled by CHECK)
    -- Prevent circular dependency using recursive CTE
    WITH RECURSIVE dep_chain AS (
        SELECT NEW.task_id AS ancestor, 1 AS depth
        UNION ALL
        SELECT td.depends_on_task_id, dc.depth + 1
        FROM task_dependencies td
        JOIN dep_chain dc ON td.task_id = dc.ancestor
        WHERE dc.depth < 50
    )
    SELECT COUNT(*) INTO v_depth
    FROM dep_chain
    WHERE ancestor = NEW.depends_on_task_id;

    IF v_depth > 0 THEN
        RAISE EXCEPTION 'Circular dependency detected for task %', NEW.task_id
            USING HINT = 'This dependency would create a cycle';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_task_dependencies_cycle_check
    BEFORE INSERT OR UPDATE ON task_dependencies
    FOR EACH ROW EXECUTE FUNCTION check_task_dependency_cycle();

-- ============================================================
-- FUNCTION: Log task changes to audit log
-- ============================================================

CREATE OR REPLACE FUNCTION log_task_changes()
RETURNS TRIGGER AS $$
DECLARE
    v_changes JSONB := '{}'::JSONB;
    v_old JSONB := '{}'::JSONB;
    v_new JSONB := '{}'::JSONB;
    v_action VARCHAR(50);
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_action := 'created';
        v_new := row_to_json(NEW)::JSONB;
    ELSIF TG_OP = 'UPDATE' THEN
        v_action := 'updated';
        v_old := row_to_json(OLD)::JSONB;
        v_new := row_to_json(NEW)::JSONB;
        -- Only log if status changed (for simplicity; extend as needed)
        IF OLD.status IS DISTINCT FROM NEW.status THEN
            v_action := 'status_changed';
        END IF;
    ELSIF TG_OP = 'DELETE' THEN
        v_action := 'deleted';
        v_old := row_to_json(OLD)::JSONB;
    END IF;

    INSERT INTO task_audit_log (log_id, task_id, user_id, action, old_value, new_value)
    VALUES (
        gen_random_uuid()::VARCHAR(36),
        COALESCE(NEW.task_id, OLD.task_id),
        -- Note: user_id must be set by application via session variable or context
        current_setting('app.current_user_id', TRUE)::VARCHAR(36),
        v_action,
        v_old,
        v_new
    );

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tasks_audit
    AFTER INSERT OR UPDATE OR DELETE ON tasks
    FOR EACH ROW EXECUTE FUNCTION log_task_changes();