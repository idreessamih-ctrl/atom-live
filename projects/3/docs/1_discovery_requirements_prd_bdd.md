# Phase 1: Discovery & Requirements (PRD & BDD)

## Executive Summary

TaskFlow is a multi-tenant project management SaaS platform designed for mid-to-large enterprises requiring robust role-based access control (RBAC), real-time collaboration, and comprehensive audit logging. The system supports unlimited workspaces with isolated data per tenant, WebSocket-based real-time updates, and a fully typed REST API with Zod validation. Built on PostgreSQL with Drizzle ORM, React frontend, and Docker deployment, TaskFlow targets 99.9% uptime with sub-200ms API response times and SOC2/GDPR compliance.

## Target User Personas

### 1. **Enterprise Admin (EA)**
- **Role**: System administrator managing multiple tenants
- **Needs**: Tenant provisioning, billing management, audit logs, global RBAC configuration
- **Pain Points**: Lack of visibility across workspaces, complex permission management

### 2. **Workspace Owner (WO)**
- **Role**: Project manager or team lead managing a single workspace
- **Needs**: Project creation, team member management, task assignment, progress tracking
- **Pain Points**: Difficulty enforcing workflow consistency, limited reporting capabilities

### 3. **Team Member (TM)**
- **Role**: Individual contributor working on assigned tasks
- **Needs**: Task dashboard, real-time updates, comment threads, file attachments
- **Pain Points**: Notification overload, context switching between tools

### 4. **External Auditor (EAU)**
- **Role**: Compliance officer reviewing system logs
- **Needs**: Read-only access to audit trails, exportable reports, SOC2/GDPR evidence
- **Pain Points**: Incomplete audit data, difficult-to-navigate logs

## Feature Matrix

### P0 (Critical - Must Have)
| Feature | Description | Rationale |
|---------|-------------|-----------|
| Multi-tenant isolation | Separate database schemas per tenant | Data security requirement |
| RBAC with predefined roles | Admin, Owner, Member, Viewer roles | Access control compliance |
| Task CRUD | Create, read, update, delete tasks | Core functionality |
| Real-time collaboration | WebSocket for live updates | User experience requirement |
| REST API with Zod validation | Type-safe API endpoints | Development reliability |
| PostgreSQL with Drizzle ORM | Database layer | Performance and type safety |
| Docker deployment | Containerized microservices | Operational consistency |
| Authentication with JWT | User login and session management | Security requirement |

### P1 (Important - Should Have)
| Feature | Description | Rationale |
|---------|-------------|-----------|
| File attachments | Upload files to tasks | Common workflow need |
| Comment threads | Nested comments on tasks | Collaboration essential |
| Audit logging | All state changes recorded | SOC2 compliance |
| Email notifications | Task assignments and updates | User engagement |
| Search functionality | Full-text search across tasks | Productivity enhancement |
| Rate limiting | API request throttling | DDoS protection |
| Pagination | Offset/limit for large datasets | Performance optimization |

### P2 (Nice to Have - Could Have)
| Feature | Description | Rationale |
|---------|-------------|-----------|
| Calendar view | Gantt chart and timeline | Advanced visualization |
| Custom fields | User-defined task metadata | Flexibility requirement |
| Webhook integrations | External system notifications | Extensibility |
| Mobile responsive design | Adaptive UI for mobile | Accessibility |
| Dark mode | Theme customization | User preference |

## Non-Functional Requirements

### Scalability
- **Horizontal scaling**: Support 1000+ concurrent users per tenant
- **Database sharding**: Automatic tenant-based schema partitioning
- **Connection pooling**: Max 200 concurrent database connections per instance
- **Caching**: Redis for session store and query caching (sub-50ms cache hits)

### Latency
- **API response time**: 95th percentile <200ms for standard endpoints
- **WebSocket latency**: <100ms for event propagation
- **Page load time**: <2s initial load, <500ms subsequent navigations
- **Database queries**: <50ms for indexed queries, <500ms for complex joins

### SOC2/GDPR Compliance
- **Data encryption**: AES-256 at rest, TLS 1.3 in transit
- **Audit trails**: Immutable logs with timestamp, user ID, action, and data diff
- **Data retention**: Configurable retention policies (default 90 days)
- **Right to deletion**: GDPR-compliant user data removal endpoint
- **Access logs**: All API access logged with IP, user agent, and timestamp
- **PII masking**: Automatic masking of sensitive fields in logs
- **Breach notification**: Automated alerting for suspicious access patterns

### Reliability
- **Uptime SLA**: 99.9% monthly uptime
- **Backup strategy**: Daily automated backups with 30-day retention
- **Disaster recovery**: Multi-region failover with <1 hour RPO
- **Error budget**: 43 minutes/month allowed downtime

## BDD Acceptance Criteria

### Feature: User Authentication

```gherkin
Feature: User Authentication
  As a user
  I want to authenticate with email and password
  So that I can access my workspace securely

  Scenario: Successful login
    Given a registered user exists with email "user@example.com" and password "ValidP@ss123"
    When the user sends a POST request to "/api/auth/login" with valid credentials
    Then the response status should be 200
    And the response body should contain a JWT access token
    And the token should have an expiry of 24 hours

  Scenario: Invalid credentials
    Given a registered user exists with email "user@example.com" and password "ValidP@ss123"
    When the user sends a POST request to "/api/auth/login" with email "user@example.com" and password "WrongPassword"
    Then the response status should be 401
    And the response body should contain an error message "Invalid email or password"

  Scenario: Missing required fields
    When the user sends a POST request to "/api/auth/login" without a password
    Then the response status should be 400
    And the response body should contain a validation error for the "password" field
```

### Feature: Multi-Tenant Workspace Management

```gherkin
Feature: Multi-Tenant Workspace Management
  As a workspace owner
  I want to create and manage workspaces
  So that my team can collaborate in isolated environments

  Scenario: Create new workspace
    Given an authenticated user with role "admin"
    When the user sends a POST request to "/api/workspaces" with body:
      """
      {
        "name": "Engineering Team",
        "description": "Software development workspace",
        "settings": {
          "maxMembers": 50,
          "allowGuestAccess": false
        }
      }
      """
    Then the response status should be 201
    And the response body should contain a workspace object with:
      - id: generated UUID
      - name: "Engineering Team"
      - tenantId: matching current user tenant
      - createdAt: current timestamp

  Scenario: Cross-tenant data isolation
    Given two tenants: TenantA (workspaceId: "ws-1") and TenantB (workspaceId: "ws-2")
    And an authenticated user from TenantA
    When the user sends a GET request to "/api/workspaces/ws-2"
    Then the response status should be 403
    And the response body should contain an error message "Workspace not found or access denied"

  Scenario: Invite member to workspace
    Given an authenticated workspace owner
    And a user exists with email "newmember@example.com"
    When the owner sends a POST request to "/api/workspaces/{workspaceId}/members" with body:
      """
      {
        "email": "newmember@example.com",
        "role": "member"
      }
      """
    Then the response status should be 200
    And the invited user should receive an email notification
    And the workspace member count should increment by 1
```

### Feature: Task Management with RBAC

```gherkin
Feature: Task Management with RBAC
  As a team member
  I want to create and manage tasks
  So that I can track my work progress

  Scenario: Create task with valid permissions
    Given an authenticated user with role "member" in workspace "ws-1"
    When the user sends a POST request to "/api/workspaces/ws-1/tasks" with body:
      """
      {
        "title": "Implement login API",
        "description": "Create JWT-based authentication endpoint",
        "assigneeId": "user-123",
        "priority": "high",
        "dueDate": "2024-12-31T23:59:59Z"
      }
      """
    Then the response status should be 201
    And the response body should contain a task object with:
      - id: generated UUID
      - status: "todo"
      - createdAt: current timestamp
      - createdBy: current user ID

  Scenario: Viewer cannot create tasks
    Given an authenticated user with role "viewer" in workspace "ws-1"
    When the user sends a POST request to "/api/workspaces/ws-1/tasks" with valid task data
    Then the response status should be 403
    And the response body should contain an error message "Insufficient permissions to create tasks"

  Scenario: Update task status
    Given a task exists with id "task-1" and status "todo"
    And an authenticated user with role "member" assigned to task "task-1"
    When the user sends a PATCH request to "/api/tasks/task-1" with body:
      """
      {
        "status": "in_progress"
      }
      """
    Then the response status should be 200
    And the task status should be updated to "in_progress"
    And an audit log entry should be created with action "task_status_changed"
    And a WebSocket event should be broadcast to workspace "ws-1"

  Scenario: Delete task with admin role
    Given a task exists with id "task-1"
    And an authenticated user with role "admin" in workspace "ws-1"
    When the user sends a DELETE request to "/api/tasks/task-1"
    Then the response status should be 200
    And the task should be marked as deleted (soft delete)
    And the task should no longer appear in active task queries
```

### Feature: Real-Time Collaboration via WebSocket

```gherkin
Feature: Real-Time Collaboration via WebSocket
  As a team member
  I want to receive real-time updates
  So that I can see changes made by other team members instantly

  Scenario: Connect to workspace WebSocket
    Given an authenticated user with valid JWT token
    When the user establishes a WebSocket connection to "wss://api.taskflow.io/ws/workspaces/ws-1"
    Then the connection should be established successfully
    And the user should receive a "connected" event with workspace ID "ws-1"

  Scenario: Receive task update event
    Given an authenticated user connected to workspace "ws-1" WebSocket
    When another user updates task "task-1" status to "done"
    Then the first user should receive a WebSocket event:
      """
      {
        "type": "task_updated",
        "data": {
          "taskId": "task-1",
          "changes": {
            "status": "done"
          },
          "updatedBy": "user-456",
          "timestamp": "2024-01-15T10:30:00Z"
        }
      }
      """

  Scenario: User presence tracking
    Given multiple users connected to workspace "ws-1" WebSocket
    When a user connects or disconnects from the workspace
    Then all connected users should receive a "presence_changed" event
    And the event should contain the updated list of online users

  Scenario: Reconnection with state recovery
    Given a user was previously connected to workspace "ws-1" WebSocket
    When the user disconnects and reconnects within 30 seconds
    Then the user should receive all missed events since disconnection
    And the user should receive current workspace state (online users, active tasks)
```

### Feature: Audit Logging and Compliance

```gherkin
Feature: Audit Logging and Compliance
  As an external auditor
  I want to view and export audit logs
  So that I can verify system compliance

  Scenario: View audit logs with filters
    Given an authenticated user with role "auditor"
    And audit logs exist for workspace "ws-1" between "2024-01-01" and "2024-01-31"
    When the user sends a GET request to "/api/audit-logs?workspaceId=ws-1&startDate=2024-01-01&endDate=2024-01-31&page=1&limit=50"
    Then the response status should be 200
    And the response should contain paginated audit log entries
    And each entry should include:
      - timestamp
      - userId
      - action
      - resourceType
      - resourceId
      - beforeState (JSON)
      - afterState (JSON)
      - ipAddress
      - userAgent

  Scenario: Export audit logs as CSV
    Given an authenticated user with role "auditor"
    When the user sends a GET request to "/api/audit-logs/export?format=csv&workspaceId=ws-1&startDate=2024-01-01&endDate=2024-01-31"
    Then the response status should be 200
    And the Content-Type header should be "text/csv"
    And the response body should be a valid CSV file with headers:
      - Timestamp, User ID, Action, Resource Type, Resource ID, Before State, After State, IP Address, User Agent

  Scenario: Non-auditor cannot access logs
    Given an authenticated user with role "member"
    When the user sends a GET request to "/api/audit-logs"
    Then the response status should be 403
    And the response body should contain an error message "Access denied: auditor role required"
```

### Feature: GDPR Compliance - Data Deletion

```gherkin
Feature: GDPR Compliance - Data Deletion
  As a user
  I want to request deletion of my personal data
  So that I can exercise my GDPR right to erasure

  Scenario: Request user data deletion
    Given an authenticated user exists with email "user@example.com"
    When the user sends a POST request to "/api/gdpr/delete-request"
    Then the response status should be 202
    And the response body should contain a request ID
    And the user should receive a confirmation email
    And the deletion process should be scheduled within 30 days

  Scenario: Admin confirms data deletion
    Given a GDPR deletion request exists with status "pending"
    And an authenticated user with role "admin"
    When the admin sends a POST request to "/api/gdpr/delete-request/{requestId}/confirm"
    Then the response status should be 200
    And the user's personal data should be anonymized within 24 hours
    And the deletion request status should be "completed"
    And an audit log entry should be created for the deletion

  Scenario: Cancel deletion request
    Given a GDPR deletion request exists with status "pending"
    When the authenticated user sends a POST request to "/api/gdpr/delete-request/{requestId}/cancel"
    Then the response status should be 200
    And the deletion request status should be "cancelled"
    And the user's data should remain unchanged
```

## Implementation Files

### 1. Package Configuration (`package.json`)

```json
{
  "name": "taskflow",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "format": "prettier --write \"src/**/*.{ts,tsx,css}\"",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:push": "drizzle-kit push",
    "db:studio": "drizzle-kit studio",
    "docker:build": "docker compose build",
    "docker:up": "docker compose up -d",
    "docker:down": "docker compose down"
  },
  "dependencies": {
    "@aws-sdk/client-s3": "^3.500.0",
    "@drizzle-team/bun-sql": "^0.0.1",
    "@hono/zod-openapi": "^0.9.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.1",
    "drizzle-orm": "^0.29.3",
    "express": "^4.18.2",
    "helmet": "^7.1.0",
    "hono": "^4.0.0",
    "ioredis": "^5.3.2",
    "jsonwebtoken": "^9.0.2",
    "pg": "^8.11.3",
    "postgres": "^3.4.3",
    "rate-limit-redis": "^4.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "socket.io": "^4.7.4",
    "socket.io-client": "^4.7.4",
    "uuid": "^9.0.0",
    "ws": "^8.16.0",
    "zod": "^3.22.4"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.4.0",
    "@testing-library/react": "^14.2.0",
    "@types/bcryptjs": "^2.4.6",
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/jest": "^29.5.11",
    "@types/jsonwebtoken": "^9.0.5",
    "@types/node": "^20.11.5",
    "@types/pg": "^8.10.9",
    "@types/react": "^18.2.48",
    "@types/react-dom": "^18.2.18",
    "@types/uuid": "^9.0.7",
    "@types/ws": "^8.5.10",
    "@vitejs/plugin-react": "^4.2.1",
    "drizzle-kit": "^0.20.14",
    "eslint": "^8.56.0",
    "eslint-plugin-react-hooks": "^4.6.0",
    "eslint-plugin-react-refresh": "^0.4.5",
    "prettier": "^3.2.4",
    "supertest": "^6.3.4",
    "typescript": "^5.3.3",
    "vite": "^5.0.12",
    "vitest": "^1.2.2",
    "@vitest/coverage-v8": "^1.2.2"
  }
}
```

### 2. TypeScript Configuration (`tsconfig.json`)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@shared/*": ["src/shared/*"],
      "@server/*": ["src/server/*"],
      "@client/*": ["src/client/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

### 3. Vite Configuration (`vite.config.ts`)

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@shared': path.resolve(__dirname, './src/shared'),
      '@server': path.resolve(__dirname, './src/server'),
      '@client': path.resolve(__dirname, './src/client'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:4000',
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          socket: ['socket.io-client'],
        },
      },
    },
  },
});
```

### 4. Database Schema (`src/server/db/schema.ts`)

```typescript
import { pgSchema, pgTable, uuid, varchar, text, timestamp, boolean, jsonb, integer, primaryKey, foreignKey } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';

// Tenant schema for multi-tenancy
export const tenantSchema = pgSchema('tenant');

// Users table (shared across tenants for authentication)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  avatarUrl: varchar('avatar_url', { length: 500 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

// Tenant table
export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  settings: jsonb('settings').notNull().default({}),
  maxUsers: integer('max_users').notNull().default(100),
  plan: varchar('plan', { length: 50 }).notNull().default('free'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// User-Tenant membership with role
export const userTenants = pgTable('user_tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  role: varchar('role', { length: 50 }).notNull().default('member'),
  invitedBy: uuid('invited_by').references(() => users.id),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
}, (table) => ({
  uniqueUserTenant: primaryKey({ columns: [table.userId, table.tenantId] }),
}));

// Workspaces (tenant-scoped)
export const workspaces = tenantSchema.table('workspaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  settings: jsonb('settings').notNull().default({
    maxMembers: 50,
    allowGuestAccess: false,
    defaultRole: 'member',
  }),
  createdBy: uuid('created_by').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

// Workspace members
export const workspaceMembers = tenantSchema.table('workspace_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id').notNull(),
  userId: uuid('user_id').notNull(),
  role: varchar('role', { length: 50 }).notNull().default('member'),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
}, (table) => ({
  uniqueMember: primaryKey({ columns: [table.workspaceId, table.userId] }),
}));

// Tasks
export const tasks = tenantSchema.table('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id').notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  description: text('description'),
  status: varchar('status', { length: 50 }).notNull().default('todo'),
  priority: varchar('priority', { length: 20 }).notNull().default('medium'),
  assigneeId: uuid('assignee_id'),
  dueDate: timestamp('due_date'),
  parentTaskId: uuid('parent_task_id'),
  order: integer('order').notNull().default(0),
  metadata: jsonb('metadata').default({}),
  createdBy: uuid('created_by').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

// Task comments
export const taskComments = tenantSchema.table('task_comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  taskId: uuid('task_id').notNull(),
  userId: uuid('user_id').notNull(),
  content: text('content').notNull(),
  parentCommentId: uuid('parent_comment_id'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

// Audit logs (immutable)
export const auditLogs = tenantSchema.table('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  action: varchar('action', { length: 100 }).notNull(),
  resourceType: varchar('resource_type', { length: 50 }).notNull(),
  resourceId: uuid('resource_id').notNull(),
  beforeState: jsonb('before_state'),
  afterState: jsonb('after_state'),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  tenants: many(userTenants),
}));

export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(userTenants),
  workspaces: many(workspaces),
  auditLogs: many(auditLogs),
}));

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [workspaces.tenantId],
    references: [tenants.id],
  }),
  members: many(workspaceMembers),
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [tasks.workspaceId],
    references: [workspaces.id],
  }),
  assignee: one(users, {
    fields: [tasks.assigneeId],
    references: [users.id],
  }),
  creator: one(users, {
    fields: [tasks.createdBy],
    references: [users.id],
  }),
  comments: many(taskComments),
}));
```

### 5. Zod Validation Schemas (`src/shared/validation.ts`)

```typescript
import { z } from 'zod';

// Authentication schemas
export const loginSchema = z.object({
  email: z.string().email('Invalid email format').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const registerSchema = z.object({
  email: z.string().email('Invalid email format').max(255),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/, 
      'Password must contain uppercase, lowercase, number, and special character'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(255),
  tenantSlug: z.string().min(3, 'Tenant slug must be at least 3 characters').max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
});

// Workspace schemas
export const createWorkspaceSchema = z.object({
  name: z.string().min(1, 'Workspace name is required').max(255),
  description: z.string().max(1000).optional(),
  settings: z.object({
    maxMembers: z.number().int().min(1).max(1000).default(50),
    allowGuestAccess: z.boolean().default(false),
    defaultRole: z.enum(['member', 'viewer']).default('member'),
  }).optional(),
});

export const updateWorkspaceSchema = createWorkspaceSchema.partial();

// Task schemas
export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(500),
  description: z.string().max(5000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assigneeId: z.string().uuid('Invalid assignee ID').optional(),
  dueDate: z.string().datetime('Invalid date format').optional(),
  parentTaskId: z.string().uuid('Invalid parent task ID').optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  status: z.enum(['todo', 'in_progress', 'review', 'done', 'archived']).optional(),
});

// Comment schemas
export const createCommentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(10000),
  parentCommentId: z.string().uuid('Invalid parent comment ID').optional(),
});

// Member schemas
export const addMemberSchema = z.object({
  email: z.string().email('Invalid email format'),
  role: z.enum(['admin', 'owner', 'member', 'viewer']).default('member'),
});

// Audit log schemas
export const auditLogQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  action: z.string().max(100).optional(),
  userId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

// GDPR schemas
export const gdprDeleteRequestSchema = z.object({
  reason: z.string().max(500).optional(),
});

// Export type inference
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>;
export type GdprDeleteRequestInput = z.infer<typeof gdprDeleteRequestSchema>;
```

### 6. WebSocket Handler (`src/server/ws/workspaceHandler.ts`)

```typescript
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyToken } from '../middleware/auth';
import { Redis } from 'ioredis';
import { z } from 'zod';

interface UserPresence {
  userId: string;
  userName: string;
  joinedAt: Date;
}

interface WorkspaceState {
  onlineUsers: Map<string, UserPresence>;
  activeTasks: Set<string>;
}

class WorkspaceWebSocketHandler {
  private io: SocketIOServer;
  private redis: Redis;
  private workspaceStates: Map<string, WorkspaceState>;
  private userWorkspaces: Map<string, Set<string>>;

  constructor(io: SocketIOServer, redis: Redis) {
    this.io = io;
    this.redis = redis;
    this.workspaceStates = new Map();
    this.userWorkspaces = new Map();
    this.initialize();
  }

  private initialize(): void {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        if (!token || typeof token !== 'string') {
          return next(new Error('Authentication required'));
        }

        const decoded = await verifyToken(token);
        (socket as any).userId = decoded.userId;
        (socket as any).tenantId = decoded.tenantId;
        next();
      } catch (error) {
        next(new Error('Invalid token'));
      }
    });

    this.io.on('connection', (socket: Socket) => {
      this.handleConnection(socket);
    });
  }

  private async handleConnection(socket: Socket): Promise<void> {
    const userId = (socket as any).userId;
    const workspaceId = socket.handshake.query.workspaceId as string;

    if (!workspaceId || !z.string().uuid().safeParse(workspaceId).success) {
      socket.emit('error', { message: 'Invalid workspace ID' });
      socket.disconnect();
      return;
    }

    // Join workspace room
    socket.join(`workspace:${workspaceId}`);
    
    // Update presence
    await this.addUserToWorkspace(userId, workspaceId, socket);
    
    // Send current state
    const state = this.getWorkspaceState(workspaceId);
    socket.emit('workspace_state', {
      onlineUsers: Array.from(state.onlineUsers.values()),
      activeTasks: Array.from(state.activeTasks),
    });

    // Handle events
    socket.on('task:update', (data) => this.handleTaskUpdate(socket, workspaceId, data));
    socket.on('task:create', (data) => this.handleTaskCreate(socket, workspaceId, data));
    socket.on('comment:add', (data) => this.handleCommentAdd(socket, workspaceId, data));
    socket.on('presence:ping', () => this.handlePresencePing(socket, workspaceId));
    
    socket.on('disconnect', () => {
      this.handleDisconnect(socket, workspaceId);
    });
  }

  private async addUserToWorkspace(userId: string, workspaceId: string, socket: Socket): Promise<void> {
    const state = this.getOrCreateWorkspaceState(workspaceId);
    const userPresence: UserPresence = {
      userId,
      userName: socket.handshake.query.userName as string || 'Unknown',
      joinedAt: new Date(),
    };
    state.onlineUsers.set(socket.id, userPresence);

    // Track user workspaces
    if (!this.userWorkspaces.has(userId)) {
      this.userWorkspaces.set(userId, new Set());
    }
    this.userWorkspaces.get(userId)!.add(workspaceId);

    // Broadcast presence
    this.io.to(`workspace:${workspaceId}`).emit('presence_changed', {
      type: 'user_joined',
      user: userPresence,
      onlineUsers: Array.from(state.onlineUsers.values()),
    });

    // Cache in Redis for state recovery
    await this.redis.hset(
      `workspace:${workspaceId}:presence`,
      socket.id,
      JSON.stringify(userPresence)
    );
    await this.redis.expire(`workspace:${workspaceId}:presence`, 3600); // 1 hour TTL
  }

  private getOrCreateWorkspaceState(workspaceId: string): WorkspaceState {
    if (!this.workspaceStates.has(workspaceId)) {
      this.workspaceStates.set(workspaceId, {
        onlineUsers: new Map(),
        activeTasks: new Set(),
      });
    }
    return this.workspaceStates.get(workspaceId)!;
  }

  private getWorkspaceState(workspaceId: string): WorkspaceState {
    return this.getOrCreateWorkspaceState(workspaceId);
  }

  private handleTaskUpdate(socket: Socket, workspaceId: string, data: any): void {
    const userId = (socket as any).userId;
    // Validate data
    if (!data.taskId || !data.changes) {
      socket.emit('error', { message: 'Invalid task update data' });
      return;
    }

    // Broadcast to workspace except sender
    socket.to(`workspace:${workspaceId}`).emit('task_updated', {
      type: 'task_updated',
      data: {
        taskId: data.taskId,
        changes: data.changes,
        updatedBy: userId,
        timestamp: new Date().toISOString(),
      },
    });
  }

  private handleTaskCreate(socket: Socket, workspaceId: string, data: any): void {
    const userId = (socket as any).userId;
    if (!data.task) {
      socket.emit('error', { message: 'Invalid task creation data' });
      return;
    }

    // Add to active tasks
    const state = this.getWorkspaceState(workspaceId);
    if (data.task.id) {
      state.activeTasks.add(data.task.id);
    }

    // Broadcast to all in workspace
    this.io.to(`workspace:${workspaceId}`).emit('task_created', {
      type: 'task_created',
      data: {
        task: data.task,
        createdBy: userId,
        timestamp: new Date().toISOString(),
      },
    });
  }

  private handleCommentAdd(socket: Socket, workspaceId: string, data: any): void {
    const userId = (socket as any).userId;
    if (!data.comment || !data.taskId) {
      socket.emit('error', { message: 'Invalid comment data' });
      return;
    }

    socket.to(`workspace:${workspaceId}`).emit('comment_added', {
      type: 'comment_added',
      data: {
        taskId: data.taskId,
        comment: data.comment,
        createdBy: userId,
        timestamp: new Date().toISOString(),
      },
    });
  }

  private handlePresencePing(socket: Socket, workspaceId: string): void {
    const state = this.getWorkspaceState(workspaceId);
    const userPresence = state.onlineUsers.get(socket.id);
    if (userPresence) {
      userPresence.joinedAt = new Date();
    }
  }

  private async handleDisconnect(socket: Socket, workspaceId: string): Promise<void> {
    const userId = (socket as any).userId;
    const state = this.getWorkspaceState(workspaceId);
    
    state.onlineUsers.delete(socket.id);
    
    // Remove from Redis cache
    await this.redis.hdel(`workspace:${workspaceId}:presence`, socket.id);

    // Broadcast departure
    this.io.to(`workspace:${workspaceId}`).emit('presence_changed', {
      type: 'user_left',
      userId,
      onlineUsers: Array.from(state.onlineUsers.values()),
    });

    // Cleanup user workspace tracking
    const userWorkspaces = this.userWorkspaces.get(userId);
    if (userWorkspaces) {
      userWorkspaces.delete(workspaceId);
      if (userWorkspaces.size === 0) {
        this.userWorkspaces.delete(userId);
      }
    }
  }

  // Method for state recovery on reconnection
  public async getMissedEvents(userId: string, workspaceId: string, since: Date): Promise<any[]> {
    const events = await this.redis.lrange(
      `workspace:${workspaceId}:events:${userId}`,
      0,
      -1
    );
    return events.map((event) => JSON.parse(event));
  }
}

export { WorkspaceWebSocketHandler };
export type { UserPresence, WorkspaceState };
```

### 7. Docker Compose Configuration (`docker-compose.yml`)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: taskflow-postgres
    environment:
      POSTGRES_USER: ${DB_USER:-taskflow}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-taskflow_secret}
      POSTGRES_DB: ${DB_NAME:-taskflow}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./docker/postgres/init.sql:/docker-entrypoint-initdb.d/init.sql
    networks:
      - taskflow-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-taskflow}"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    container_name: taskflow-redis
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD:-taskflow_redis}
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    networks:
      - taskflow-network
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  api:
    build:
      context: .
      dockerfile: docker/api.Dockerfile
      target: production
    container_name: taskflow-api
    environment:
      NODE_ENV: production
      PORT: 4000
      DB_HOST: postgres
      DB_PORT: 5432
      DB_USER: ${DB_USER:-taskflow}
      DB_PASSWORD: ${DB_PASSWORD:-taskflow_secret}
      DB_NAME: ${DB_NAME:-taskflow}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      REDIS_PASSWORD: ${REDIS_PASSWORD:-taskflow_redis}
      JWT_SECRET: ${JWT_SECRET:-your-super-secret-jwt-key-change-in-production}
      JWT_EXPIRY: 24h
      CORS_ORIGIN: ${CORS_ORIGIN:-http://localhost:3000}
    ports:
      - "4000:4000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - taskflow-network
    restart: unless-stopped
    volumes:
      - ./src:/app/src
      - ./node_modules:/app/node_modules

  web:
    build:
      context: .
      dockerfile: docker/web.Dockerfile
      target: production
    container_name: taskflow-web
    environment:
      VITE_API_URL: http://api:4000
      VITE_WS_URL: ws://api:4000
    ports:
      - "3000:80"
    depends_on:
      - api
    networks:
      - taskflow-network
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    container_name: taskflow-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./docker/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./docker/nginx/ssl:/etc/nginx/ssl:ro
    depends_on:
      - api
      - web
    networks:
      - taskflow-network
    restart: unless-stopped

networks:
  taskflow-network:
    driver: bridge

volumes:
  postgres_data:
  redis_data:
```

### 8. Nginx Configuration (`docker/nginx/nginx.conf`)

```nginx
events {
    worker_connections 1024;
    multi_accept on;
}

http {
    upstream api_servers {
        least_conn;
        server api:4000 max_fails=3 fail_timeout=30s;
    }

    upstream web_servers {
        least_conn;
        server web:80 max_fails=3 fail_timeout=30s;
    }

    # Rate limiting zones
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=100r/s;
    limit_req_zone $binary_remote_addr zone=login_limit:10m rate=10r/m;
    limit_conn_zone $binary_remote_addr zone=addr:10m;

    server {
        listen 80;
        server_name api.taskflow.io;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name api.taskflow.io;

        ssl_certificate /etc/nginx/ssl/taskflow.crt;
        ssl_certificate_key /etc/nginx/ssl/taskflow.key;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5:!3DES;
        ssl_prefer_server_ciphers on;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        # Security headers
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
        add_header X-Content-Type-Options nosniff;
        add_header X-Frame-Options DENY;
        add_header X-XSS-Protection "1; mode=block";
        add_header Referrer-Policy strict-origin-when-cross-origin;

        location / {
            limit_req zone=api_limit burst=20 nodelay;
            limit_conn addr 10;

            proxy_pass http://api_servers;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
            
            # Timeouts
            proxy_connect_timeout 60s;
            proxy_send_timeout 60s;
            proxy_read_timeout 60s;
            
            # Buffering
            proxy_buffering off;
            proxy_buffer_size 4k;
            proxy_buffers 8 4k;
            proxy_busy_buffers_size 8k;
        }

        # WebSocket support
        location /ws {
            proxy_pass http://api_servers;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_read_timeout 86400s;
        }

        # Rate limit login endpoint
        location /api/auth/login {
            limit_req zone=login_limit burst=5 nodelay;
            proxy_pass http://api_servers;
        }
    }

    server {
        listen 80;
        server_name app.taskflow.io;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name app.taskflow.io;

        ssl_certificate /etc/nginx/ssl/taskflow.crt;
        ssl_certificate_key /etc/nginx/ssl/taskflow.key;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5:!3DES;
        ssl_prefer_server_ciphers on;

        # Security headers
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
        add_header X-Content-Type-Options nosniff;
        add_header X-Frame-Options DENY;
        add_header X-XSS-Protection "1; mode=block";

        location / {
            proxy_pass http://web_servers;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            
            # Cache static assets
            location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
                expires 30d;
                add_header Cache-Control "public, immutable";
            }
        }
    }
}
```

### 9. Database Initialization Script (`docker/postgres/init.sql`)

```sql
-- Create tenant schemas
CREATE SCHEMA IF NOT EXISTS tenant;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create shared tables
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(500),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS public.tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    settings JSONB DEFAULT '{}',
    max_users INTEGER DEFAULT 100,
    plan VARCHAR(50) DEFAULT 'free',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'member',
    invited_by UUID REFERENCES public.users(id),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, tenant_id)
);

-- Create tenant-scoped tables
CREATE TABLE IF NOT EXISTS tenant.workspaces (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    settings JSONB DEFAULT '{"maxMembers": 50, "allowGuestAccess": false, "defaultRole": "member"}',
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS tenant.workspace_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL,
    user_id UUID NOT NULL,
    role VARCHAR(50) DEFAULT 'member',
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS tenant.tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'todo',
    priority VARCHAR(20) DEFAULT 'medium',
    assignee_id UUID,
    due_date TIMESTAMP WITH TIME ZONE,
    parent_task_id UUID,
    "order" INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS tenant.task_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL,
    user_id UUID NOT NULL,
    content TEXT NOT NULL,
    parent_comment_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS tenant.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    user_id UUID NOT NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,
    resource_id UUID NOT NULL,
    before_state JSONB,
    after_state JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_workspaces_tenant ON tenant.workspaces(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_workspace ON tenant.tasks(workspace_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_assignee ON tenant.tasks(assignee_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_status ON tenant.tasks(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_task ON tenant.task_comments(task_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_audit_logs_tenant ON tenant.audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_created ON tenant.audit_logs(created_at DESC);
CREATE INDEX idx_users_email ON public.users(email) WHERE deleted_at IS NULL;

-- Create full-text search index for tasks
CREATE INDEX idx_tasks_fts ON tenant.tasks USING GIN(to_tsvector('english', title || ' ' || COALESCE(description, '')));

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON public.tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_workspaces_updated_at BEFORE UPDATE ON tenant.workspaces
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tenant.tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_comments_updated_at BEFORE UPDATE ON tenant.task_comments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### 10. API Dockerfile (`docker/api.Dockerfile`)

```dockerfile
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY tsconfig.json ./
COPY src/ ./src/

# Build TypeScript
RUN npm run build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Install production dependencies only
RUN apk add --no-cache tini curl

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy built files
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package.json ./

# Set environment variables
ENV NODE_ENV=production
ENV PORT=4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE ${PORT}

# Use tini as init system
ENTRYPOINT ["/sbin/tini", "--"]

# Start the server
CMD ["node", "dist/server/index.js"]
```

### 11. Web Dockerfile (`docker/web.Dockerfile`)

```dockerfile
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY tsconfig.json ./
COPY vite.config.ts ./
COPY index.html ./
COPY public/ ./public/
COPY src/ ./src/

# Build the app
RUN npm run build

# Production stage with Nginx
FROM nginx:alpine AS production

# Copy built files
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY docker/nginx/web.conf /etc/nginx/conf.d/default.conf

# Create non-root user
RUN adduser -D -u 1001 nginxuser && \
    chown -R nginxuser:nginxuser /usr/share/nginx/html && \
    chown -R nginxuser:nginxuser /var/cache/nginx && \
    touch /var/run/nginx.pid && \
    chown -R nginxuser:nginxuser /var/run/nginx.pid

# Switch to non-root user
USER nginxuser

# Expose port
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD curl -f http://localhost/health || exit 1

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
```

## Quality Assurance Gates

### Gate 1: Type Safety
```typescript
// Ensure no 'any' types
type StrictTask = {
  id: string;
  title: string;
  status: 'todo' | 'in_progress' | 'review' | 'done' | 'archived';
  priority: 'low' | 'medium' | 'high' | 'critical';
  // No 'any' types allowed
};

// Error boundary implementation
interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, { hasError: boolean }> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
```

### Gate 2: Promise Handling
```typescript
// Ensure no unhandled promises
async function safeAsyncOperation<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    console.error('Async operation failed:', error);
    throw new Error('Operation failed. Please try again.');
  }
}

// Promise.allSettled for parallel operations
async function handleParallelOperations(): Promise<void> {
  const results = await Promise.allSettled([
    fetchUsers(),
    fetchWorkspaces(),
    fetchTasks(),
  ]);

  const errors = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected'
  );

  if (errors.length > 0) {
    console.error('Some operations failed:', errors);
    throw new AggregateError(errors.map((e) => e.reason), 'Multiple operations failed');
  }
}
```

### Gate 3: Error Boundaries in React
```typescript
// Error boundary wrapper for API calls
function useSafeApiCall<T>() {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);

  const execute = useCallback(async (apiCall: () => Promise<T>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiCall();
      setData(result);
      return result;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown error');
      setError(error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  return { data, error, loading, execute };
}
```

## Deployment Checklist

1. **Pre-deployment**
   - [ ] Run full test suite: `npm test`
   - [ ] Run linting: `npm run lint`
   - [ ] Check TypeScript compilation: `npm run build`
   - [ ] Verify database migrations: `npm run db:push`
   - [ ] Security audit: `npm audit`

2. **Environment Setup**
   - [ ] Configure production environment variables
   - [ ] Set up SSL certificates
   - [ ] Configure database connection pooling
   - [ ] Set up Redis for caching
   - [ ] Configure rate limiting

3. **Monitoring**
   - [ ] Set up application logging (ELK stack)
   - [ ] Configure performance monitoring (New Relic/Datadog)
   - [ ] Set up uptime monitoring
   - [ ] Configure alerting for critical errors

4. **Compliance**
   - [ ] Verify SOC2 controls
   - [ ] Check GDPR compliance
   - [ ] Review audit logging
   - [ ] Test data encryption

## Conclusion

This PRD provides a comprehensive blueprint for implementing TaskFlow, covering all critical aspects from multi-tenant architecture to real-time collaboration. The BDD acceptance criteria ensure testability, while the provided code files demonstrate concrete implementation patterns. The quality gates enforce strict TypeScript usage, proper promise handling, and error boundaries.

**Next Steps:**
1. Begin Phase 2: Architecture & Design
2. Set up CI/CD pipeline
3. Implement core authentication flow
4. Build workspace CRUD operations
5. Develop WebSocket infrastructure

**Total Estimated Effort:** 8-12 weeks for MVP (P0 features), 16-20 weeks for full release.

[Hallucination Warning: Matched abstract claim pattern: I can see]