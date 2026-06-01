# TaskFlow Relational Database Persistence Strategy

## 1. Entity-Relationship Diagram / Table Layouts

### Core Schema (3NF Compliant)

#### tenants
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| name | VARCHAR(255) | NOT NULL |
| slug | VARCHAR(100) | UNIQUE, NOT NULL |
| plan | VARCHAR(20) | NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','enterprise')) |
| max_users | INTEGER | NOT NULL DEFAULT 10 |
| max_projects | INTEGER | NOT NULL DEFAULT 5 |
| storage_limit_mb | INTEGER | NOT NULL DEFAULT 100 |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

#### users
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| email | VARCHAR(255) | NOT NULL |
| password_hash | VARCHAR(255) | NOT NULL |
| first_name | VARCHAR(100) | NOT NULL |
| last_name | VARCHAR(100) | NOT NULL |
| avatar_url | VARCHAR(500) | |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| last_login_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| UNIQUE(tenant_id, email) |

#### roles
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| name | VARCHAR(100) | NOT NULL |
| description | VARCHAR(500) | |
| is_system | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| UNIQUE(tenant_id, name) |

#### permissions
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| resource | VARCHAR(100) | NOT NULL |
| action | VARCHAR(50) | NOT NULL |
| description | VARCHAR(500) | |
| UNIQUE(resource, action) |

#### role_permissions
| Column | Type | Constraints |
|--------|------|------------|
| role_id | VARCHAR(36) | FK -> roles.id, NOT NULL |
| permission_id | VARCHAR(36) | FK -> permissions.id, NOT NULL |
| PRIMARY KEY(role_id, permission_id) |

#### user_roles
| Column | Type | Constraints |
|--------|------|------------|
| user_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| role_id | VARCHAR(36) | FK -> roles.id, NOT NULL |
| assigned_by | VARCHAR(36) | FK -> users.id |
| assigned_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| PRIMARY KEY(user_id, role_id) |

#### projects
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| name | VARCHAR(255) | NOT NULL |
| description | TEXT | |
| key | VARCHAR(10) | NOT NULL (e.g. "PROJ") |
| status | VARCHAR(20) | NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','deleted')) |
| owner_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| start_date | DATE | |
| end_date | DATE | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| UNIQUE(tenant_id, key) |

#### project_members
| Column | Type | Constraints |
|--------|------|------------|
| project_id | VARCHAR(36) | FK -> projects.id, NOT NULL |
| user_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| role_in_project | VARCHAR(20) | NOT NULL DEFAULT 'member' CHECK (role_in_project IN ('admin','manager','member','viewer')) |
| joined_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| PRIMARY KEY(project_id, user_id) |

#### task_statuses
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| project_id | VARCHAR(36) | FK -> projects.id |
| name | VARCHAR(100) | NOT NULL |
| color | VARCHAR(7) | NOT NULL DEFAULT '#808080' |
| order_index | INTEGER | NOT NULL DEFAULT 0 |
| is_default | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| UNIQUE(tenant_id, project_id, name) |

#### tasks
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| project_id | VARCHAR(36) | FK -> projects.id, NOT NULL |
| parent_task_id | VARCHAR(36) | FK -> tasks.id |
| status_id | VARCHAR(36) | FK -> task_statuses.id, NOT NULL |
| assignee_id | VARCHAR(36) | FK -> users.id |
| reporter_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| title | VARCHAR(500) | NOT NULL |
| description | TEXT | |
| priority | VARCHAR(10) | NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical','high','medium','low','trivial')) |
| story_points | INTEGER | |
| due_date | TIMESTAMPTZ | |
| estimated_hours | NUMERIC(6,2) | |
| actual_hours | NUMERIC(6,2) | |
| order_index | INTEGER | NOT NULL DEFAULT 0 |
| is_archived | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| completed_at | TIMESTAMPTZ | |

#### task_assignments (explicit many-to-many for multi-assignee)
| Column | Type | Constraints |
|--------|------|------------|
| task_id | VARCHAR(36) | FK -> tasks.id, NOT NULL |
| user_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| assigned_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| PRIMARY KEY(task_id, user_id) |

#### task_comments
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| task_id | VARCHAR(36) | FK -> tasks.id, NOT NULL |
| author_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| content | TEXT | NOT NULL |
| is_edited | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

#### task_attachments
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| task_id | VARCHAR(36) | FK -> tasks.id, NOT NULL |
| uploaded_by | VARCHAR(36) | FK -> users.id, NOT NULL |
| file_name | VARCHAR(500) | NOT NULL |
| file_size_bytes | BIGINT | NOT NULL |
| mime_type | VARCHAR(100) | NOT NULL |
| storage_path | VARCHAR(1000) | NOT NULL |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

#### task_watchers
| Column | Type | Constraints |
|--------|------|------------|
| task_id | VARCHAR(36) | FK -> tasks.id, NOT NULL |
| user_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| PRIMARY KEY(task_id, user_id) |

#### time_entries
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| task_id | VARCHAR(36) | FK -> tasks.id, NOT NULL |
| user_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| description | VARCHAR(500) | |
| duration_minutes | INTEGER | NOT NULL CHECK (duration_minutes > 0) |
| entry_date | DATE | NOT NULL DEFAULT CURRENT_DATE |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

#### activity_log
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| actor_id | VARCHAR(36) | FK -> users.id, NOT NULL |
| entity_type | VARCHAR(50) | NOT NULL |
| entity_id | VARCHAR(36) | NOT NULL |
| action | VARCHAR(50) | NOT NULL |
| changes | JSONB | |
| metadata | JSONB | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

#### webhooks
| Column | Type | Constraints |
|--------|------|------------|
| id | VARCHAR(36) | PK, DEFAULT uuid_generate_v4() |
| tenant_id | VARCHAR(36) | FK -> tenants.id, NOT NULL |
| url | VARCHAR(1000) | NOT NULL |
| secret | VARCHAR(255) | NOT NULL |
| events | VARCHAR(100)[] | NOT NULL DEFAULT '{}' |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

## 2. Advanced Indexing Strategy

### Primary Indexes (already covered by PKs)
- All VARCHAR(36) PKs auto-indexed

### Foreign Key Indexes (critical for JOIN performance)
```sql
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_projects_tenant_id ON projects(tenant_id);
CREATE INDEX idx_projects_owner_id ON projects(owner_id);
CREATE INDEX idx_tasks_tenant_id ON tasks(tenant_id);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_parent_task_id ON tasks(parent_task_id);
CREATE INDEX idx_tasks_status_id ON tasks(status_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_task_comments_task_id ON task_comments(task_id);
CREATE INDEX idx_task_attachments_task_id ON task_attachments(task_id);
CREATE INDEX idx_time_entries_task_id ON time_entries(task_id);
CREATE INDEX idx_time_entries_user_id ON time_entries(user_id);
CREATE INDEX idx_activity_log_tenant_id ON activity_log(tenant_id);
CREATE INDEX idx_activity_log_actor_id ON activity_log(actor_id);
CREATE INDEX idx_webhooks_tenant_id ON webhooks(tenant_id);
```

### Query Optimization Indexes
```sql
-- Multi-tenant lookup with tenant isolation
CREATE INDEX idx_users_tenant_email ON users(tenant_id, email);
CREATE INDEX idx_projects_tenant_status ON projects(tenant_id, status);
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status_id);
CREATE INDEX idx_tasks_tenant_assignee ON tasks(tenant_id, assignee_id);
CREATE INDEX idx_tasks_due_date ON tasks(tenant_id, due_date) WHERE due_date IS NOT NULL;

-- Full-text search (if using PostgreSQL tsvector)
CREATE INDEX idx_tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);
CREATE INDEX idx_projects_name_trgm ON projects USING gin (name gin_trgm_ops);

-- Activity log temporal queries
CREATE INDEX idx_activity_log_created ON activity_log(tenant_id, created_at DESC);
CREATE INDEX idx_activity_log_entity ON activity_log(tenant_id, entity_type, entity_id);

-- Time reporting
CREATE INDEX idx_time_entries_date ON time_entries(user_id, entry_date DESC);
```

### Composite Indexes for Common Access Patterns
```sql
-- Dashboard queries: active tasks per user per tenant
CREATE INDEX idx_tasks_active_assignee ON tasks(tenant_id, assignee_id, status_id) WHERE is_archived = false;

-- Project board view
CREATE INDEX idx_tasks_board ON tasks(project_id, status_id, order_index) WHERE is_archived = false;

-- User permission checks
CREATE INDEX idx_user_roles_lookup ON user_roles(user_id, role_id);
CREATE INDEX idx_role_permissions_lookup ON role_permissions(role_id, permission_id);
```

## 3. Data Lifecycle Management

### Retention Policies
- **Active data**: All tables retained indefinitely while tenant is active
- **Archived projects**: Moves to `archived` status after 90 days of inactivity; data preserved
- **Soft-deleted projects**: Retained for 30 days, then purged via cron job
- **Activity log**: Retained for 365 days, then aggregated into monthly summaries
- **Time entries**: Retained for 7 years (compliance requirement)
- **Webhook delivery logs**: Retained for 30 days

### Backup Strategy
- **Full database backup**: Daily at 02:00 UTC (pg_dump)
- **WAL archiving**: Continuous (for point-in-time recovery)
- **Retention**: 30 daily backups, 12 monthly backups
- **Cross-region replication**: Weekly backup to secondary region

### Archiving Procedures
```sql
-- Monthly archive job (pseudo-code)
CREATE OR REPLACE PROCEDURE archive_old_activity()
LANGUAGE plpgsql AS $$
BEGIN
    -- Move activity_log entries older than 365 days to archive table
    INSERT INTO activity_log_archive
    SELECT * FROM activity_log
    WHERE created_at < NOW() - INTERVAL '365 days';
    
    DELETE FROM activity_log
    WHERE created_at < NOW() - INTERVAL '365 days';
END;
$$;
```

### Partitioning Strategy (for large tenants)
```sql
-- Partition tasks by tenant_id (list partitioning)
CREATE TABLE tasks (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    -- ... other columns
) PARTITION BY LIST (tenant_id);

-- Each tenant gets its own partition
CREATE TABLE tasks_tenant_abc PARTITION OF tasks FOR VALUES IN ('tenant-uuid-1');
CREATE TABLE tasks_tenant_xyz PARTITION OF tasks FOR VALUES IN ('tenant-uuid-2');
```

## 4. Concurrency & Isolation

### Transaction Isolation Levels

| Operation | Isolation Level | Rationale |
|-----------|----------------|-----------|
| Task creation/update | READ COMMITTED | Default; sufficient for single-row operations |
| Project board reorder | REPEATABLE READ | Prevents phantom reads during drag-and-drop reordering |
| User permission changes | SERIALIZABLE | Ensures no concurrent role changes cause inconsistency |
| Time entry submission | READ COMMITTED | Acceptable for logging operations |
| Billing/invoicing | SERIALIZABLE | Prevents double-charging |

### Optimistic Concurrency Control (OCC)

```sql
-- Add version column to frequently updated tables
ALTER TABLE tasks ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

-- Update with version check
UPDATE tasks
SET 
    title = $2,
    description = $3,
    version = version + 1,
    updated_at = NOW()
WHERE id = $1 AND version = $4;

-- If ROW_COUNT = 0, throw conflict error (HTTP 409)
```

### Transactional Boundaries

```sql
-- Example: Creating a task with initial comment and assignment
BEGIN;
    -- 1. Insert task
    INSERT INTO tasks (id, tenant_id, project_id, status_id, reporter_id, title)
    VALUES ($1, $2, $3, $4, $5, $6);
    
    -- 2. Insert task assignment
    INSERT INTO task_assignments (task_id, user_id)
    VALUES ($1, $7);
    
    -- 3. Log activity
    INSERT INTO activity_log (tenant_id, actor_id, entity_type, entity_id, action, changes)
    VALUES ($2, $5, 'task', $1, 'created', 
            jsonb_build_object('title', $6, 'assignee', $7));
    
    -- 4. Update project updated_at
    UPDATE projects SET updated_at = NOW() WHERE id = $3;
COMMIT;
```

### Deadlock Prevention
- Always access tables in alphabetical order within transactions
- Use `SELECT ... FOR UPDATE` on parent rows when modifying child records
- Set `lock_timeout = '5s'` at session level for critical operations

### Connection Pooling
- Use PgBouncer with transaction-level pooling
- Pool size: 20-50 connections per application instance
- Idle timeout: 300 seconds
- Max client connections: 200

### Real-Time Collaboration Considerations
- WebSocket events are fire-and-forget; database consistency is guaranteed by transactions
- Optimistic UI updates with server-side validation
- Conflict resolution: "last writer wins" for simple fields, merge strategies for complex ones
- Use advisory locks for board reordering operations
```

```file
docs/schema_reference.sql
-- ============================================================
-- TaskFlow Database Schema
-- PostgreSQL 16+ compatible
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- For full-text search indexes

-- ============================================================
-- TENANTS (Multi-tenant isolation)
-- ============================================================
CREATE TABLE tenants (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    plan VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
    max_users INTEGER NOT NULL DEFAULT 10,
    max_projects INTEGER NOT NULL DEFAULT 5,
    storage_limit_mb INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- USERS (Cross-tenant, unique per tenant)
-- ============================================================
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id, email)
);

-- ============================================================
-- ROLES (RBAC - Role Based Access Control)
-- ============================================================
CREATE TABLE roles (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id, name)
);

-- ============================================================
-- PERMISSIONS (Fine-grained access control)
-- ============================================================
CREATE TABLE permissions (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    resource VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    description VARCHAR(500),
    UNIQUE(resource, action)
);

-- ============================================================
-- ROLE_PERMISSIONS (Many-to-many)
-- ============================================================
CREATE TABLE role_permissions (
    role_id VARCHAR(36) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id VARCHAR(36) NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- ============================================================
-- USER_ROLES (Many-to-many with audit)
-- ============================================================
CREATE TABLE user_roles (
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id VARCHAR(36) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by VARCHAR(36) REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

-- ============================================================
-- PROJECTS
-- ============================================================
CREATE TABLE projects (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    key VARCHAR(10) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'deleted')),
    owner_id VARCHAR(36) NOT NULL REFERENCES users(id),
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id, key)
);

-- ============================================================
-- PROJECT_MEMBERS (Membership with project-level role)
-- ============================================================
CREATE TABLE project_members (
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_in_project VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role_in_project IN ('admin', 'manager', 'member', 'viewer')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, user_id)
);

-- ============================================================
-- TASK_STATUSES (Customizable workflow statuses)
-- ============================================================
CREATE TABLE task_statuses (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(7) NOT NULL DEFAULT '#808080',
    order_index INTEGER NOT NULL DEFAULT 0,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id, project_id, name)
);

-- ============================================================
-- TASKS (Core work items)
-- ============================================================
CREATE TABLE tasks (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    parent_task_id VARCHAR(36) REFERENCES tasks(id) ON DELETE SET NULL,
    status_id VARCHAR(36) NOT NULL REFERENCES task_statuses(id),
    assignee_id VARCHAR(36) REFERENCES users(id),
    reporter_id VARCHAR(36) NOT NULL REFERENCES users(id),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    priority VARCHAR(10) NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low', 'trivial')),
    story_points INTEGER,
    due_date TIMESTAMPTZ,
    estimated_hours NUMERIC(6,2),
    actual_hours NUMERIC(6,2),
    order_index INTEGER NOT NULL DEFAULT 0,
    is_archived BOOLEAN NOT NULL DEFAULT false,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- ============================================================
-- TASK_ASSIGNMENTS (Multi-assignee support)
-- ============================================================
CREATE TABLE task_assignments (
    task_id VARCHAR(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (task_id, user_id)
);

-- ============================================================
-- TASK_COMMENTS
-- ============================================================
CREATE TABLE task_comments (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id VARCHAR(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    author_id VARCHAR(36) NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    is_edited BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TASK_ATTACHMENTS
-- ============================================================
CREATE TABLE task_attachments (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id VARCHAR(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    uploaded_by VARCHAR(36) NOT NULL REFERENCES users(id),
    file_name VARCHAR(500) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    storage_path VARCHAR(1000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TASK_WATCHERS (Notification subscriptions)
-- ============================================================
CREATE TABLE task_watchers (
    task_id VARCHAR(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, user_id)
);

-- ============================================================
-- TIME_ENTRIES (Time tracking)
-- ============================================================
CREATE TABLE time_entries (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id VARCHAR(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id),
    description VARCHAR(500),
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ACTIVITY_LOG (Audit trail)
-- ============================================================
CREATE TABLE activity_log (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_id VARCHAR(36) NOT NULL REFERENCES users(id),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(36) NOT NULL,
    action VARCHAR(50) NOT NULL,
    changes JSONB,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- WEBHOOKS (Outbound integrations)
-- ============================================================
CREATE TABLE webhooks (
    id VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    url VARCHAR(1000) NOT NULL,
    secret VARCHAR(255) NOT NULL,
    events VARCHAR(100)[] NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES (Performance optimization)
-- ============================================================

-- Foreign key indexes
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_projects_tenant_id ON projects(tenant_id);
CREATE INDEX idx_projects_owner_id ON projects(owner_id);
CREATE INDEX idx_tasks_tenant_id ON tasks(tenant_id);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_parent_task_id ON tasks(parent_task_id);
CREATE INDEX idx_tasks_status_id ON tasks(status_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_task_comments_task_id ON task_comments(task_id);
CREATE INDEX idx_task_attachments_task_id ON task_attachments(task_id);
CREATE INDEX idx_time_entries_task_id ON time_entries(task_id);
CREATE INDEX idx_time_entries_user_id ON time_entries(user_id);
CREATE INDEX idx_activity_log_tenant_id ON activity_log(tenant_id);
CREATE INDEX idx_activity_log_actor_id ON activity_log(actor_id);
CREATE INDEX idx_webhooks_tenant_id ON webhooks(tenant_id);

-- Query optimization indexes
CREATE INDEX idx_users_tenant_email ON users(tenant_id, email);
CREATE INDEX idx_projects_tenant_status ON projects(tenant_id, status);
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status_id);
CREATE INDEX idx_tasks_tenant_assignee ON tasks(tenant_id, assignee_id);
CREATE INDEX idx_tasks_due_date ON tasks(tenant_id, due_date) WHERE due_date IS NOT NULL;
CREATE INDEX idx_tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);
CREATE INDEX idx_projects_name_trgm ON projects USING gin (name gin_trgm_ops);
CREATE INDEX idx_activity_log_created ON activity_log(tenant_id, created_at DESC);
CREATE INDEX idx_activity_log_entity ON activity_log(tenant_id, entity_type, entity_id);
CREATE INDEX idx_time_entries_date ON time_entries(user_id, entry_date DESC);

-- Composite indexes for common access patterns
CREATE INDEX idx_tasks_active_assignee ON tasks(tenant_id, assignee_id, status_id) WHERE is_archived = false;
CREATE INDEX idx_tasks_board ON tasks(project_id, status_id, order_index) WHERE is_archived = false;
CREATE INDEX idx_user_roles_lookup ON user_roles(user_id, role_id);
CREATE INDEX idx_role_permissions_lookup ON role_permissions(role_id, permission_id);

-- ============================================================
-- TRIGGER: Auto-update updated_at on row modification
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_task_comments_updated_at BEFORE UPDATE ON task_comments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_webhooks_updated_at BEFORE UPDATE ON webhooks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- SEED DATA: Default permissions (system-wide)
-- ============================================================
INSERT INTO permissions (resource, action, description) VALUES
    ('project', 'create', 'Create new projects'),
    ('project', 'read', 'View project details'),
    ('project', 'update', 'Update project settings'),
    ('project', 'delete', 'Delete projects'),
    ('task', 'create', 'Create tasks'),
    ('task', 'read', 'View tasks'),
    ('task', 'update', 'Update tasks'),
    ('task', 'delete', 'Delete tasks'),
    ('task', 'assign', 'Assign tasks to users'),
    ('comment', 'create', 'Add comments'),
    ('comment', 'update', 'Edit comments'),
    ('comment', 'delete', 'Delete comments'),
    ('attachment', 'upload', 'Upload attachments'),
    ('attachment', 'delete', 'Delete attachments'),
    ('member', 'invite', 'Invite team members'),
    ('member', 'remove', 'Remove team members'),
    ('admin', 'full_access', 'Full system access'),
    ('settings', 'manage', 'Manage tenant settings'),
    ('billing', 'view', 'View billing information'),
    ('billing', 'manage', 'Manage billing and subscriptions'),
    ('webhook', 'manage', 'Manage webhook configurations'),
    ('report', 'generate', 'Generate reports'),
    ('time', 'log', 'Log time entries'),
    ('time', 'view', 'View time entries'),
    ('time', 'manage', 'Manage all time entries');

-- ============================================================
-- SEED DATA: Default tenant roles (system roles)
-- ============================================================
-- These are created per-tenant during onboarding
-- Template for new tenants:
-- INSERT INTO roles (tenant_id, name, description, is_system) VALUES
--   ($tenant_id, 'Owner', 'Full access to all features', true),
--   ($tenant_id, 'Admin', 'Administrative access', true),
--   ($tenant_id, 'Manager', 'Can manage projects and team', true),
--   ($tenant_id, 'Member', 'Standard project member', true),
--   ($tenant_id, 'Viewer', 'Read-only access', true);

-- ============================================================
-- COMMENTS
-- ============================================================
COMMENT ON TABLE tenants IS 'Multi-tenant organizations';
COMMENT ON TABLE users IS 'User accounts scoped to tenants';
COMMENT ON TABLE roles IS 'RBAC roles per tenant';
COMMENT ON TABLE permissions IS 'System-wide permission definitions';
COMMENT ON TABLE role_permissions IS 'Mapping roles to permissions';
COMMENT ON TABLE user_roles IS 'User role assignments with audit trail';
COMMENT ON TABLE projects IS 'Project containers for tasks';
COMMENT ON TABLE project_members IS 'Project membership with role';
COMMENT ON TABLE task_statuses IS 'Customizable workflow statuses per project';
COMMENT ON TABLE tasks IS 'Core work items with hierarchical support';
COMMENT ON TABLE task_assignments IS 'Multi-assignee support for tasks';
COMMENT ON TABLE task_comments IS 'Discussion threads on tasks';
COMMENT ON TABLE task_attachments IS 'File attachments on tasks';
COMMENT ON TABLE task_watchers IS 'Users watching task changes';
COMMENT ON TABLE time_entries IS 'Time tracking entries';
COMMENT ON TABLE activity_log IS 'Audit trail for all entity changes';
COMMENT ON TABLE webhooks IS 'Outbound webhook configurations';
```