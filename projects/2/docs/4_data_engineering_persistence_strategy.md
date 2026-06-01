# Relational Database Persistence Strategy — SaaS Dashboard

## 1. Entity-Relationship Diagram / Table Layouts (3NF)

### Core Tables

#### `tenants`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| name         | VARCHAR(255) | NOT NULL                             |
| slug         | VARCHAR(100) | NOT NULL, UNIQUE                     |
| plan         | VARCHAR(50)  | NOT NULL DEFAULT 'free'              |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |
| updated_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

#### `users`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| tenant_id    | VARCHAR(36)  | FK -> tenants.id, NOT NULL           |
| email        | VARCHAR(255) | NOT NULL, UNIQUE(tenant_id, email)   |
| password_hash| VARCHAR(255) | NOT NULL                             |
| role         | VARCHAR(50)  | NOT NULL DEFAULT 'member'            |
| is_active    | BOOLEAN      | NOT NULL DEFAULT true                |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |
| updated_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

#### `sessions`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| user_id      | VARCHAR(36)  | FK -> users.id, NOT NULL             |
| token_hash   | VARCHAR(255) | NOT NULL, UNIQUE                     |
| expires_at   | TIMESTAMPTZ  | NOT NULL                             |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

#### `projects`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| tenant_id    | VARCHAR(36)  | FK -> tenants.id, NOT NULL           |
| name         | VARCHAR(255) | NOT NULL                             |
| description  | TEXT         |                                      |
| status       | VARCHAR(50)  | NOT NULL DEFAULT 'active'            |
| created_by   | VARCHAR(36)  | FK -> users.id, NOT NULL             |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |
| updated_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

#### `tasks`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| project_id   | VARCHAR(36)  | FK -> projects.id, NOT NULL          |
| assignee_id  | VARCHAR(36)  | FK -> users.id                       |
| title        | VARCHAR(255) | NOT NULL                             |
| description  | TEXT         |                                      |
| priority     | VARCHAR(20)  | NOT NULL DEFAULT 'medium'            |
| status       | VARCHAR(50)  | NOT NULL DEFAULT 'todo'              |
| due_date     | DATE         |                                      |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |
| updated_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

#### `task_comments`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| task_id      | VARCHAR(36)  | FK -> tasks.id, NOT NULL             |
| author_id    | VARCHAR(36)  | FK -> users.id, NOT NULL             |
| content      | TEXT         | NOT NULL                             |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

#### `audit_logs`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PK, UUID v4                          |
| tenant_id    | VARCHAR(36)  | FK -> tenants.id, NOT NULL           |
| user_id      | VARCHAR(36)  | FK -> users.id                       |
| action       | VARCHAR(255) | NOT NULL                             |
| entity_type  | VARCHAR(100) | NOT NULL                             |
| entity_id    | VARCHAR(36)  | NOT NULL                             |
| old_values   | JSONB        |                                      |
| new_values   | JSONB        |                                      |
| created_at   | TIMESTAMPTZ  | NOT NULL DEFAULT NOW()               |

## 2. Advanced Indexing Strategy

### Primary Indexes
- All PKs: clustered B-tree on `id`

### Foreign Key Indexes (B-tree)
```sql
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_projects_tenant_id ON projects(tenant_id);
CREATE INDEX idx_projects_created_by ON projects(created_by);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_task_comments_task_id ON task_comments(task_id);
CREATE INDEX idx_audit_logs_tenant_id ON audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
```

### Composite Indexes (Query Patterns)
```sql
-- Tenant-scoped lookups
CREATE INDEX idx_users_tenant_email ON users(tenant_id, email);
CREATE INDEX idx_projects_tenant_status ON projects(tenant_id, status);
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status);
CREATE INDEX idx_tasks_assignee_status ON tasks(assignee_id, status);

-- Audit log time-range queries
CREATE INDEX idx_audit_logs_tenant_created ON audit_logs(tenant_id, created_at);

-- Session expiry cleanup
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
```

### Partial Indexes
```sql
-- Active users only
CREATE INDEX idx_active_users ON users(tenant_id) WHERE is_active = true;

-- Open tasks for dashboards
CREATE INDEX idx_open_tasks ON tasks(project_id) WHERE status NOT IN ('done', 'cancelled');
```

## 3. Data Lifecycle Management

### Retention Policies
| Table         | Retention Policy                          | Action                |
|---------------|-------------------------------------------|-----------------------|
| sessions      | Delete expired rows + 30 days             | DELETE cron           |
| audit_logs    | Keep 90 days for active, 365 for archived | Partition by month    |
| task_comments | Keep indefinitely                         | Soft delete + archive |
| tasks         | Keep 3 years after status='done'          | Archive to cold table |

### Backup Strategy
- Daily: Full database dump (pg_dump) at 02:00 UTC
- Hourly: WAL archiving for point-in-time recovery
- Retention: 30 daily backups, 12 monthly backups
- Storage: Encrypted S3 bucket with lifecycle policy

### Archiving
- Monthly job: Move audit_logs older than 90 days to `audit_logs_archive` table
- Yearly job: Move completed tasks older than 3 years to `tasks_archive` table
- Archive tables: Same schema, no FK constraints, compressed storage

## 4. Concurrency & Isolation

### Transaction Isolation Levels
| Operation Type          | Isolation Level     | Rationale                              |
|-------------------------|---------------------|----------------------------------------|
| User registration       | READ COMMITTED      | Standard, no phantom concerns          |
| Task status updates     | REPEATABLE READ     | Prevent lost updates on concurrent edits|
| Project creation        | READ COMMITTED      | Simple insert, low contention          |
| Dashboard aggregation   | READ COMMITTED      | Read-only, stale data acceptable       |
| Audit log writes        | READ UNCOMMITTED    | Performance critical, no rollback needed|

### Optimistic Concurrency Control
```sql
-- All updatable tables include `updated_at` timestamp
UPDATE tasks 
SET status = 'in_progress', updated_at = NOW()
WHERE id = $1 AND updated_at = $2
RETURNING *;
```
- Application checks: `if (result.rowCount === 0) throw new ConflictError('Stale data')`

### Transactional Boundaries
```sql
-- Example: Create project with initial task
BEGIN;
  INSERT INTO projects (...) VALUES (...) RETURNING id INTO project_id;
  INSERT INTO tasks (project_id, title, status) VALUES (project_id, 'Initial setup', 'todo');
  INSERT INTO audit_logs (tenant_id, user_id, action, entity_type, entity_id, new_values)
    VALUES ($tenant, $user, 'create', 'project', project_id, row_to_json(project_row));
COMMIT;
```
- All multi-table mutations wrapped in explicit BEGIN/COMMIT
- Rollback on any failure
- Maximum transaction duration: 5 seconds (enforced by application timeout)

### Deadlock Prevention
- Always access tables in alphabetical order within transactions
- Use `pg_advisory_lock` for long-running batch operations
- Set `lock_timeout = 5000` in PostgreSQL session config
</file>

```file path="docs/schema_reference.sql"
-- ============================================
-- SaaS Dashboard Database Schema
-- PostgreSQL 16+
-- ============================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- CORE TABLES
-- ============================================

CREATE TABLE tenants (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    plan VARCHAR(50) NOT NULL DEFAULT 'free',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT tenants_slug_check CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT tenants_plan_check CHECK (plan IN ('free', 'starter', 'business', 'enterprise'))
);

CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    tenant_id VARCHAR(36) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'member',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_users_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT uq_users_tenant_email UNIQUE (tenant_id, email),
    CONSTRAINT users_role_check CHECK (role IN ('admin', 'manager', 'member', 'viewer')),
    CONSTRAINT users_email_check CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE TABLE sessions (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    user_id VARCHAR(36) NOT NULL,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE projects (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    tenant_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    created_by VARCHAR(36) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_projects_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_projects_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT projects_status_check CHECK (status IN ('active', 'archived', 'completed', 'cancelled'))
);

CREATE TABLE tasks (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    project_id VARCHAR(36) NOT NULL,
    assignee_id VARCHAR(36),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    priority VARCHAR(20) NOT NULL DEFAULT 'medium',
    status VARCHAR(50) NOT NULL DEFAULT 'todo',
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_tasks_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_tasks_assignee FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT tasks_priority_check CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    CONSTRAINT tasks_status_check CHECK (status IN ('todo', 'in_progress', 'review', 'done', 'cancelled'))
);

CREATE TABLE task_comments (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    task_id VARCHAR(36) NOT NULL,
    author_id VARCHAR(36) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_comments_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    CONSTRAINT fk_comments_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE audit_logs (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    tenant_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36),
    action VARCHAR(255) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(36) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_audit_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================
-- INDEXES
-- ============================================

-- Foreign key indexes
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_projects_tenant_id ON projects(tenant_id);
CREATE INDEX idx_projects_created_by ON projects(created_by);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_task_comments_task_id ON task_comments(task_id);
CREATE INDEX idx_audit_logs_tenant_id ON audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);

-- Composite indexes for query patterns
CREATE INDEX idx_users_tenant_email ON users(tenant_id, email);
CREATE INDEX idx_projects_tenant_status ON projects(tenant_id, status);
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status);
CREATE INDEX idx_tasks_assignee_status ON tasks(assignee_id, status);
CREATE INDEX idx_audit_logs_tenant_created ON audit_logs(tenant_id, created_at);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- Partial indexes
CREATE INDEX idx_active_users ON users(tenant_id) WHERE is_active = true;
CREATE INDEX idx_open_tasks ON tasks(project_id) WHERE status NOT IN ('done', 'cancelled');

-- ============================================
-- TRIGGER: auto-update updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tenants_updated_at
    BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_tasks_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ARCHIVE TABLES (for data lifecycle)
-- ============================================

CREATE TABLE audit_logs_archive (LIKE audit_logs INCLUDING ALL);
ALTER TABLE audit_logs_archive ALTER COLUMN id SET DEFAULT uuid_generate_v4()::text;
ALTER TABLE audit_logs_archive DROP CONSTRAINT IF EXISTS fk_audit_tenant;
ALTER TABLE audit_logs_archive DROP CONSTRAINT IF EXISTS fk_audit_user;

CREATE TABLE tasks_archive (LIKE tasks INCLUDING ALL);
ALTER TABLE tasks_archive ALTER COLUMN id SET DEFAULT uuid_generate_v4()::text;
ALTER TABLE tasks_archive DROP CONSTRAINT IF EXISTS fk_tasks_project;
ALTER TABLE tasks_archive DROP CONSTRAINT IF EXISTS fk_tasks_assignee;
```</file>

[DESTRUCTIVE SQL DETECTED: \bALTER\s+TABLE\s+\w+\s+DROP\b — human review required]

**Automated Action:** Wrote 1 files to /tmp/atom-builds/atom_2