# PHASE 3: SYSTEM ARCHITECTURE & C4 MODELING

## Enterprise Systems Engineering Directive - Task Planner API

---

## ARCHITECTURAL DECLARATION

**CONFIRMED:** This document presents the complete system architecture for the Task Planner API, utilizing C4 Model representation across all four abstraction levels. The architecture follows Domain-Driven Design (DDD) principles with Event-Driven Architecture patterns.

**Architecture Style:** Hybrid Microservices with Event-Driven Core
**Deployment Model:** Cloud-Native (AWS ECS Fargate + Aurora PostgreSQL)
**Communication Protocol:** REST + gRPC + Async Events (RabbitMQ)
**Caching Strategy:** Multi-Layer (Redis + CDN + Application)

---

## SECTION 1: SYSTEM CONTEXT DIAGRAM (C4 Level 1)

```mermaid
C4Context
  title System Context diagram for Task Planner API

  Person(pm, "Project Manager", "Creates projects, assigns tasks, monitors progress")
  Person(dev, "Developer", "Views tasks, updates status, adds comments")
  Person(admin, "System Admin", "Monitors health, manages access, audits logs")

  System_Boundary(task_planner, "Task Planner System") {
    System(tp_api, "Task Planner API", "Allows users to manage tasks, projects, and workflows")
    System_Ext(auth_provider, "Auth0", "Handles authentication and authorization")
    System_Ext(email_svc, "SendGrid", "Sends email notifications")
    System_Ext(storage, "AWS S3", "Stores attachments and exports")
    System_Ext(monitoring, "Datadog", "Provides observability and alerting")
  }

  Rel(pm, tp_api, "Uses", "HTTPS/REST")
  Rel(dev, tp_api, "Uses", "HTTPS/REST")
  Rel(admin, tp_api, "Administers", "HTTPS/REST")
  Rel(tp_api, auth_provider, "Validates tokens", "OAuth2/JWT")
  Rel(tp_api, email_svc, "Sends emails", "SMTP/API")
  Rel(tp_api, storage, "Stores files", "S3 API")
  Rel(tp_api, monitoring, "Reports metrics", "HTTP/StatsD")

  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

---

## SECTION 2: CONTAINER DIAGRAM (C4 Level 2)

```mermaid
C4Container
  title Container diagram for Task Planner API

  Person(pm, "Project Manager", "End user")
  Person(dev, "Developer", "End user")
  Person(admin, "System Admin", "Operations")

  System_Boundary(task_planner, "Task Planner System") {
    Container(api_gateway, "API Gateway", "Kong", "Routes requests, rate limits, authenticates")
    Container(web_app, "Web Application", "React/Next.js", "Provides frontend UI")
    Container(load_balancer, "Load Balancer", "AWS ALB", "Distributes traffic across instances")

    Container_Boundary(services, "Microservices") {
      Container(auth_svc, "Auth Service", "Node.js/Express", "Handles authentication, token management")
      Container(task_svc, "Task Service", "Node.js/Express", "Manages CRUD for tasks")
      Container(project_svc, "Project Service", "Node.js/Express", "Manages projects and membership")
      Container(notification_svc, "Notification Service", "Node.js/Express", "Sends emails, webhooks, push notifications")
      Container(search_svc, "Search Service", "Node.js/Express", "Provides full-text search capabilities")
      Container(audit_svc, "Audit Service", "Node.js/Express", "Logs all state changes for compliance")
    }

    ContainerDb(primary_db, "Primary Database", "PostgreSQL 16", "Stores tasks, projects, users")
    ContainerDb(cache, "Cache Layer", "Redis 7", "Caches sessions, task lists, rate limits")
    ContainerDb(search_index, "Search Index", "Elasticsearch 8", "Full-text search engine")
    ContainerDb(message_broker, "Message Broker", "RabbitMQ 3.12", "Async event processing")
    ContainerDb(analytics_db, "Analytics Database", "ClickHouse", "Time-series analytics")

    Container(worker_pool, "Worker Pool", "Node.js/Bull", "Processes background jobs")
    Container(scheduler, "Scheduler", "node-cron", "Triggers periodic tasks")
  }

  System_Ext(auth0, "Auth0", "Identity provider")
  System_Ext(sendgrid, "SendGrid", "Email service")
  System_Ext(s3, "AWS S3", "File storage")
  System_Ext(datadog, "Datadog", "Monitoring")

  Rel(pm, load_balancer, "HTTPS", "443")
  Rel(dev, load_balancer, "HTTPS", "443")
  Rel(admin, load_balancer, "HTTPS", "443")
  Rel(load_balancer, api_gateway, "Routes traffic", "HTTPS")
  Rel(api_gateway, web_app, "Serves UI", "HTTPS")
  Rel(api_gateway, auth_svc, "Routes /auth/*", "gRPC")
  Rel(api_gateway, task_svc, "Routes /tasks/*", "gRPC")
  Rel(api_gateway, project_svc, "Routes /projects/*", "gRPC")
  Rel(api_gateway, search_svc, "Routes /search/*", "gRPC")
  Rel(api_gateway, audit_svc, "Routes /audit/*", "gRPC")

  Rel(auth_svc, primary_db, "Reads/Writes", "TypeORM")
  Rel(task_svc, primary_db, "Reads/Writes", "TypeORM")
  Rel(project_svc, primary_db, "Reads/Writes", "TypeORM")
  Rel(audit_svc, primary_db, "Reads/Writes", "TypeORM")

  Rel(task_svc, cache, "Caches tasks", "Redis Protocol")
  Rel(project_svc, cache, "Caches projects", "Redis Protocol")
  Rel(auth_svc, cache, "Caches sessions", "Redis Protocol")

  Rel(task_svc, message_broker, "Publishes events", "AMQP")
  Rel(project_svc, message_broker, "Publishes events", "AMQP")
  Rel(notification_svc, message_broker, "Consumes events", "AMQP")
  Rel(audit_svc, message_broker, "Consumes events", "AMQP")

  Rel(worker_pool, message_broker, "Processes jobs", "AMQP")
  Rel(scheduler, worker_pool, "Enqueues jobs", "Bull Queue")

  Rel(search_svc, search_index, "Indexes/Searches", "REST API")
  Rel(notification_svc, sendgrid, "Sends emails", "SMTP")
  Rel(audit_svc, analytics_db, "Writes events", "ClickHouse Protocol")
  Rel(worker_pool, s3, "Stores exports", "S3 API")

  Rel(auth_svc, auth0, "Validates tokens", "OAuth2")
  Rel(audit_svc, datadog, "Reports metrics", "StatsD")

  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

---

## SECTION 3: COMPONENT DIAGRAM (C4 Level 3)

### 3.1 Task Service Internal Components

```mermaid
C4Component
  title Component diagram for Task Service

  Container_Boundary(task_svc, "Task Service") {
    Component(router, "Router", "Express Router", "Handles HTTP routing and middleware")
    Component(validator, "Request Validator", "Joi/Zod", "Validates incoming requests")
    Component(auth_middleware, "Auth Middleware", "Custom", "Verifies JWT tokens")
    Component(rate_limiter, "Rate Limiter", "express-rate-limit", "Enforces rate limits per user")
    Component(cache_middleware, "Cache Middleware", "Custom/Redis", "Caches GET responses")

    Component_Boundary(controllers, "Controllers") {
      Component(task_controller, "TaskController", "Class", "Handles CRUD operations")
      Component(assignment_controller, "AssignmentController", "Class", "Handles task assignments")
      Component(workflow_controller, "WorkflowController", "Class", "Handles status transitions")
      Component(comment_controller, "CommentController", "Class", "Handles task comments")
    }

    Component_Boundary(services, "Services") {
      Component(task_service, "TaskService", "Class", "Core business logic for tasks")
      Component(assignment_service, "AssignmentService", "Class", "Assignment business logic")
      Component(workflow_service, "WorkflowService", "Class", "State machine logic")
      Component(comment_service, "CommentService", "Class", "Comment business logic")
      Component(notification_service, "NotificationService", "Class", "Publishes events to RabbitMQ")
      Component(cache_service, "CacheService", "Class", "Redis interaction layer")
    }

    Component_Boundary(repositories, "Repositories") {
      Component(task_repo, "TaskRepository", "Class", "Database access for tasks")
      Component(project_repo, "ProjectRepository", "Class", "Database access for projects")
      Component(user_repo, "UserRepository", "Class", "Database access for users")
      Component(comment_repo, "CommentRepository", "Class", "Database access for comments")
    }

    Component_Boundary(domain, "Domain Models") {
      Component(task_entity, "Task Entity", "TypeORM Entity", "Task data model")
      Component(project_entity, "Project Entity", "TypeORM Entity", "Project data model")
      Component(user_entity, "User Entity", "TypeORM Entity", "User data model")
      Component(comment_entity, "Comment Entity", "TypeORM Entity", "Comment data model")
      Component(value_objects, "Value Objects", "Classes", "Status, Priority, Assignment")
    }

    Component(event_publisher, "Event Publisher", "amqplib", "Publishes domain events")
    Component(event_consumer, "Event Consumer", "amqplib", "Consumes events from other services")
  }

  Rel(router, auth_middleware, "Authenticates")
  Rel(router, rate_limiter, "Rate limits")
  Rel(router, validator, "Validates")
  Rel(router, cache_middleware, "Caches")
  Rel(router, task_controller, "Routes /tasks")
  Rel(router, assignment_controller, "Routes /tasks/:id/assign")
  Rel(router, workflow_controller, "Routes /tasks/:id/status")
  Rel(router, comment_controller, "Routes /tasks/:id/comments")

  Rel(task_controller, task_service, "Calls")
  Rel(assignment_controller, assignment_service, "Calls")
  Rel(workflow_controller, workflow_service, "Calls")
  Rel(comment_controller, comment_service, "Calls")

  Rel(task_service, task_repo, "Uses")
  Rel(task_service, project_repo, "Uses")
  Rel(task_service, user_repo, "Uses")
  Rel(task_service, notification_service, "Notifies")
  Rel(task_service, cache_service, "Caches")
  Rel(assignment_service, task_repo, "Uses")
  Rel(assignment_service, user_repo, "Uses")
  Rel(workflow_service, task_repo, "Uses")
  Rel(comment_service, comment_repo, "Uses")

  Rel(task_repo, task_entity, "Maps to")
  Rel(project_repo, project_entity, "Maps to")
  Rel(user_repo, user_entity, "Maps to")
  Rel(comment_repo, comment_entity, "Maps to")

  Rel(notification_service, event_publisher, "Publishes")
  Rel(event_publisher, message_broker, "Writes to")
  Rel(event_consumer, message_broker, "Reads from")
```

### 3.2 Event-Driven Architecture Components

```mermaid
C4Component
  title Event-Driven Architecture Components

  Container_Boundary(event_system, "Event System") {
    Component(domain_events, "Domain Events", "Classes", "TaskCreated, TaskUpdated, TaskAssigned, etc.")
    Component(event_bus, "Event Bus", "RabbitMQ", "Message routing and delivery")
    Component(event_store, "Event Store", "PostgreSQL", "Persists all events for audit")
    Component(event_handler_registry, "Event Handler Registry", "Map", "Routes events to handlers")
    Component(dead_letter_queue, "Dead Letter Queue", "RabbitMQ DLQ", "Failed message handling")
    Component(retry_policy, "Retry Policy", "Exponential Backoff", "Automatic retry logic")

    Component_Boundary(event_handlers, "Event Handlers") {
      Component(task_created_handler, "TaskCreatedHandler", "Class", "Indexes in Elasticsearch")
      Component(task_updated_handler, "TaskUpdatedHandler", "Class", "Invalidates cache")
      Component(task_assigned_handler, "TaskAssignedHandler", "Class", "Sends notification")
      Component(project_created_handler, "ProjectCreatedHandler", "Class", "Creates default workflow")
      Component(status_changed_handler, "StatusChangedHandler", "Class", "Logs to audit trail")
    }

    Component_Boundary(event_publishers, "Event Publishers") {
      Component(task_event_publisher, "TaskEventPublisher", "Class", "Publishes task domain events")
      Component(project_event_publisher, "ProjectEventPublisher", "Class", "Publishes project domain events")
      Component(comment_event_publisher, "CommentEventPublisher", "Class", "Publishes comment events")
    }
  }

  Rel(domain_events, event_bus, "Published to")
  Rel(event_bus, event_handler_registry, "Routed to")
  Rel(event_handler_registry, task_created_handler, "Dispatches")
  Rel(event_handler_registry, task_updated_handler, "Dispatches")
  Rel(event_handler_registry, task_assigned_handler, "Dispatches")
  Rel(event_handler_registry, project_created_handler, "Dispatches")
  Rel(event_handler_registry, status_changed_handler, "Dispatches")

  Rel(event_bus, dead_letter_queue, "Failed messages")
  Rel(dead_letter_queue, retry_policy, "Retry logic")
  Rel(retry_policy, event_bus, "Requeues")

  Rel(task_event_publisher, domain_events, "Creates")
  Rel(project_event_publisher, domain_events, "Creates")
  Rel(comment_event_publisher, domain_events, "Creates")

  Rel(task_created_handler, search_index, "Indexes document")
  Rel(task_updated_handler, cache, "Invalidates key")
  Rel(task_assigned_handler, notification_svc, "Triggers notification")
  Rel(status_changed_handler, audit_svc, "Logs event")
```

---

## SECTION 4: CODE DIAGRAM / CLASS DIAGRAM (C4 Level 4)

### 4.1 Core Domain Entities

```mermaid
classDiagram
  class User {
    +UUID id
    +String email
    +String passwordHash
    +String displayName
    +UserRole role
    +DateTime createdAt
    +DateTime updatedAt
    +DateTime lastLoginAt
    +Boolean isActive
    +create()
    +updateProfile()
    +changePassword()
    +deactivate()
    +validatePassword()
  }

  class Project {
    +UUID id
    +String name
    +String description
    +ProjectStatus status
    +UUID ownerId
    +DateTime createdAt
    +DateTime updatedAt
    +DateTime deadline
    +create()
    +update()
    +archive()
    +addMember()
    +removeMember()
  }

  class Task {
    +UUID id
    +String title
    +String description
    +TaskPriority priority
    +TaskStatus status
    +UUID projectId
    +UUID assigneeId
    +UUID creatorId
    +DateTime createdAt
    +DateTime updatedAt
    +DateTime dueDate
    +DateTime completedAt
    +Int estimatedHours
    +Int actualHours
    +List~Tag~ tags
    +create()
    +update()
    +assign()
    +changeStatus()
    +addComment()
    +addAttachment()
    +calculateProgress()
  }

  class Comment {
    +UUID id
    +UUID taskId
    +UUID authorId
    +String content
    +DateTime createdAt
    +DateTime updatedAt
    +Boolean isEdited
    +create()
    +update()
    +delete()
  }

  class Attachment {
    +UUID id
    +UUID taskId
    +UUID uploadedBy
    +String fileName
    +String fileUrl
    +Int fileSize
    +String mimeType
    +DateTime uploadedAt
    +upload()
    +delete()
  }

  class Tag {
    +UUID id
    +String name
    +String color
    +UUID projectId
    +create()
    +update()
  }

  class WorkflowState {
    +String name
    +TaskStatus status
    +List~String~ allowedTransitions
    +Boolean isInitial
    +Boolean isFinal
    +validateTransition()
    +getNextStates()
  }

  class AuditLog {
    +UUID id
    +UUID entityId
    +String entityType
    +String action
    +JSON previousState
    +JSON newState
    +UUID actorId
    +String ipAddress
    +String userAgent
    +DateTime timestamp
    +log()
    +query()
  }

  class Notification {
    +UUID id
    +UUID recipientId
    +String type
    +String title
    +String body
    +JSON metadata
    +Boolean isRead
    +DateTime createdAt
    +DateTime readAt
    +send()
    +markAsRead()
    +batchSend()
  }

  User "1" --> "*" Project : owns
  User "1" --> "*" Task : creates
  User "1" --> "*" Comment : writes
  User "1" --> "*" Task : assigned to
  User "1" --> "*" Notification : receives
  User "1" --> "*" AuditLog : performs

  Project "1" --> "*" Task : contains
  Project "1" --> "*" User : members
  Project "1" --> "*" Tag : defines
  Project "1" --> "*" WorkflowState : has

  Task "1" --> "*" Comment : has
  Task "1" --> "*" Attachment : has
  Task "1" --> "*" Tag : tagged with
  Task "1" --> "1" WorkflowState : current state

  AuditLog "*" --> "1" Task : tracks
  AuditLog "*" --> "1" Project : tracks
  AuditLog "*" --> "1" User : tracks
```

### 4.2 Service Layer Classes

```mermaid
classDiagram
  class TaskService {
    +createTask(dto: CreateTaskDTO): Task
    +getTask(id: UUID): Task
    +updateTask(id: UUID, dto: UpdateTaskDTO): Task
    +deleteTask(id: UUID): void
    +listTasks(filters: TaskFilters): PaginatedResult~Task~
    +assignTask(taskId: UUID, userId: UUID): Task
    +changeStatus(taskId: UUID, newStatus: TaskStatus): Task
    -validateBusinessRules(task: Task): void
    -publishDomainEvent(event: DomainEvent): void
    -invalidateCache(taskId: UUID): void
  }

  class ProjectService {
    +createProject(dto: CreateProjectDTO): Project
    +getProject(id: UUID): Project
    +updateProject(id: UUID, dto: UpdateProjectDTO): Project
    +archiveProject(id: UUID): void
    +addMember(projectId: UUID, userId: UUID): void
    +removeMember(projectId: UUID, userId: UUID): void
    +getProjectMetrics(id: UUID): ProjectMetrics
    -validateMembership(userId: UUID, projectId: UUID): boolean
  }

  class AuthService {
    +register(dto: RegisterDTO): AuthResponse
    +login(dto: LoginDTO): AuthResponse
    +refreshToken(refreshToken: String): AuthResponse
    +logout(userId: UUID): void
    +validateToken(token: String): TokenPayload
    +generateToken(user: User): String
    +generateRefreshToken(user: User): String
    -hashPassword(password: String): String
    -verifyPassword(password: String, hash: String): boolean
  }

  class NotificationService {
    +sendEmail(recipient: String, template: String, data: Object): void
    +sendPushNotification(userId: UUID, notification: Notification): void
    +sendWebhook(projectId: UUID, event: DomainEvent): void
    +createNotification(userId: UUID, type: String, data: Object): Notification
    +markAsRead(notificationId: UUID): void
    +getUserNotifications(userId: UUID, filters: Object): PaginatedResult~Notification~
    -renderTemplate(template: String, data: Object): String
  }

  class SearchService {
    +indexTask(task: Task): void
    +updateIndex(task: Task): void
    +removeFromIndex(taskId: UUID): void
    +search(query: String, filters: SearchFilters): SearchResult
    +suggest(prefix: String): List~String~
    +reindexAll(): void
    -buildQuery(query: String, filters: SearchFilters): Object
  }

  class AuditService {
    +logAction(entityType: String, entityId: UUID, action: String, previous: Object, new: Object, actor: UUID, ip: String, agent: String): void
    +getEntityHistory(entityType: String, entityId: UUID): List~AuditLog~
    +getUserActions(userId: UUID, from: DateTime, to: DateTime): List~AuditLog~
    +exportAuditLog(filters: AuditFilters): Stream
    -maskSensitiveData(data: Object): Object
  }

  class CacheService {
    +get~T~(key: String): T
    +set~T~(key: String, value: T, ttl: Int): void
    +delete(key: String): void
    +invalidatePattern(pattern: String): void
    +getOrSet~T~(key: String, ttl: Int, fetcher: Function): T
    +exists(key: String): boolean
    -generateKey(prefix: String, ...parts: String[]): String
  }

  class WorkflowEngine {
    +getValidTransitions(currentStatus: TaskStatus): List~TaskStatus~
    +canTransition(from: TaskStatus, to: TaskStatus): boolean
    +getWorkflowStates(projectId: UUID): List~WorkflowState~
    +createCustomWorkflow(projectId: UUID, states: List~WorkflowState~): void
    +validateTransition(task: Task, newStatus: TaskStatus): ValidationResult
    -loadWorkflowConfig(projectId: UUID): WorkflowConfig
  }

  TaskService --> TaskRepository : uses
  TaskService --> CacheService : uses
  TaskService --> EventPublisher : uses
  TaskService --> WorkflowEngine : uses

  ProjectService --> ProjectRepository : uses
  ProjectService --> CacheService : uses
  ProjectService --> EventPublisher : uses

  AuthService --> UserRepository : uses
  AuthService --> CacheService : uses

  NotificationService --> NotificationRepository : uses
  NotificationService --> EmailProvider : uses
  NotificationService --> PushProvider : uses

  SearchService --> ElasticsearchClient : uses
  AuditService --> AuditRepository : uses
  AuditService --> ClickHouseClient : uses
```

### 4.3 Repository Layer with TypeORM

```mermaid
classDiagram
  class BaseRepository~T~ {
    #Repository~T~ ormRepository
    +findById(id: UUID): Promise~T~
    +findAll(options: FindOptions): Promise~T[]~
    +findOne(options: FindOneOptions): Promise~T~
    +save(entity: T): Promise~T~
    +update(id: UUID, partial: Partial~T~): Promise~T~
    +delete(id: UUID): Promise~void~
    +count(options: CountOptions): Promise~number~
    #applyFilters(query: SelectQueryBuilder~T~, filters: Object): SelectQueryBuilder~T~
    #applyPagination(query: SelectQueryBuilder~T~, page: Int, limit: Int): SelectQueryBuilder~T~
    #applySorting(query: SelectQueryBuilder~T~, sort: Object): SelectQueryBuilder~T~
  }

  class TaskRepository {
    +findByProject(projectId: UUID): Promise~Task[]~
    +findByAssignee(userId: UUID): Promise~Task[]~
    +findByStatus(status: TaskStatus): Promise~Task[]~
    +findOverdue(): Promise~Task[]~
    +findByDateRange(from: DateTime, to: DateTime): Promise~Task[]~
    +getTaskMetrics(projectId: UUID): Promise~TaskMetrics~
    +bulkUpdateStatus(taskIds: UUID[], status: TaskStatus): Promise~void~
    +searchTasks(query: String, filters: TaskFilters): Promise~Task[]~
  }

  class ProjectRepository {
    +findByOwner(ownerId: UUID): Promise~Project[]~
    +findByMember(userId: UUID): Promise~Project[]~
    +getProjectStats(projectId: UUID): Promise~ProjectStats~
    +findActive(): Promise~Project[]~
    +archiveOldProjects(cutoffDate: DateTime): Promise~number~
  }

  class UserRepository {
    +findByEmail(email: String): Promise~User | null~
    +findActive(): Promise~User[]~
    +updateLastLogin(userId: UUID): Promise~void~
    +findByRole(role: UserRole): Promise~User[]~
    +searchUsers(query: String): Promise~User[]~
  }

  class CommentRepository {
    +findByTask(taskId: UUID, options: PaginationOptions): Promise~PaginatedResult~Comment~~
    +getRecentComments(userId: UUID, limit: Int): Promise~Comment[]~
    +countByTask(taskId: UUID): Promise~number~
    +deleteByTask(taskId: UUID): Promise~void~
  }

  class AuditRepository {
    +findByEntity(entityType: String, entityId: UUID): Promise~AuditLog[]~
    +findByUser(userId: UUID, from: DateTime, to: DateTime): Promise~AuditLog[]~
    +findByDateRange(from: DateTime, to: DateTime): Promise~AuditLog[]~
    +getAggregatedMetrics(from: DateTime, to: DateTime): Promise~AuditMetrics~
    +streamExport(filters: AuditFilters): ReadableStream
  }

  BaseRepository~Task~ <|-- TaskRepository
  BaseRepository~Project~ <|-- ProjectRepository
  BaseRepository~User~ <|-- UserRepository
  BaseRepository~Comment~ <|-- CommentRepository
  BaseRepository~AuditLog~ <|-- AuditRepository
```

---

## SECTION 5: EVENT-DRIVEN MESSAGING ARCHITECTURE

### 5.1 Event Schema Definitions

```typescript
// Domain Event Base Interface
interface DomainEvent {
  id: string;           // UUID v4
  type: string;         // Event type identifier
  version: number;      // Schema version for backward compatibility
  timestamp: string;    // ISO 8601 UTC
  correlationId: string; // For tracing across services
  causationId: string;  // ID of the command that caused this event
  aggregateId: string;  // ID of the aggregate root
  aggregateType: string; // Type of aggregate (Task, Project, User)
  data: Record<string, unknown>;
  metadata: EventMetadata;
}

interface EventMetadata {
  userId: string;
  ipAddress: string;
  userAgent: string;
  requestId: string;
  serviceName: string;
  environment: string;
}

// Specific Event Types
interface TaskCreatedEvent extends DomainEvent {
  type: 'task.created';
  data: {
    taskId: string;
    projectId: string;
    title: string;
    description: string;
    priority: TaskPriority;
    creatorId: string;
    dueDate?: string;
    estimatedHours?: number;
  };
}

interface TaskAssignedEvent extends DomainEvent {
  type: 'task.assigned';
  data: {
    taskId: string;
    assigneeId: string;
    previousAssigneeId?: string;
    assignedBy: string;
    timestamp: string;
  };
}

interface TaskStatusChangedEvent extends DomainEvent {
  type: 'task.status.changed';
  data: {
    taskId: string;
    previousStatus: TaskStatus;
    newStatus: TaskStatus;
    changedBy: string;
    timestamp: string;
    transitionDuration?: number; // milliseconds
  };
}

interface ProjectCreatedEvent extends DomainEvent {
  type: 'project.created';
  data: {
    projectId: string;
    name: string;
    ownerId: string;
    members: string[];
    timestamp: string;
  };
}
```

### 5.2 RabbitMQ Exchange and Queue Topology

```mermaid
graph TB
    subgraph "RabbitMQ Topology"
        subgraph "Exchanges"
            E1[Task Events Exchange<br/>type: topic<br/>durable: true]
            E2[Project Events Exchange<br/>type: topic<br/>durable: true]
            E3[Notification Events Exchange<br/>type: direct<br/>durable: true]
            E4[Dead Letter Exchange<br/>type: fanout<br/>durable: true]
            E5[Retry Exchange<br/>type: direct<br/>durable: true]
        end

        subgraph "Queues"
            Q1[Task.Search.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 30000]
            Q2[Task.Cache.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 30000]
            Q3[Task.Audit.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 60000]
            Q4[Task.Notification.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 30000]
            Q5[Project.Membership.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 30000]
            Q6[Project.Audit.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 60000]
            Q7[Notification.Email.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 10000]
            Q8[Notification.Push.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 10000]
            Q9[Notification.Webhook.Queue<br/>dlx: Dead Letter Exchange<br/>ttl: 15000]
            DLQ[Dead Letter Queue<br/>message-ttl: 86400000]
            RQ[Retry Queue<br/>message-ttl: 5000]
        end

        subgraph "Bindings"
            E1 -->|"task.created"| Q1
            E1 -->|"task.updated"| Q2
            E1 -->|"task.*"| Q3
            E1 -->|"task.assigned"| Q4
            E2 -->|"project.created"| Q5
            E2 -->|"project.*"| Q6
            E3 -->|"email"| Q7
            E3 -->|"push"| Q8
            E3 -->|"webhook"| Q9
        end

        E4 --> DLQ
        E5 --> RQ
        DLQ -->|"after ttl"| E5
        RQ -->|"after ttl"| E1
        RQ -->|"after ttl"| E2
        RQ -->|"after ttl"| E3
    end

    subgraph "Services"
        TS[Task Service]
        PS[Project Service]
        NS[Notification Service]
        SS[Search Service]
        CS[Cache Service]
        AS[Audit Service]
    end

    TS -->|"publishes"| E1
    PS -->|"publishes"| E2
    Q1 -->|"consumes"| SS
    Q2 -->|"consumes"| CS
    Q3 -->|"consumes"| AS
    Q4 -->|"consumes"| NS
    Q5 -->|"consumes"| PS
    Q6 -->|"consumes"| AS
    Q7 -->|"consumes"| NS
    Q8 -->|"consumes"| NS
    Q9 -->|"consumes"| NS
```

---

## SECTION 6: API GATEWAY CONFIGURATION

### 6.1 Kong Gateway Configuration (YAML)

```yaml
_format_version: "3.0"
_transform: true

services:
  - name: auth-service
    url: http://auth-service:3000
    protocol: grpc
    host: auth-service
    port: 50051
    routes:
      - name: auth-routes
        paths:
          - /api/v1/auth
        methods:
          - POST
          - GET
        strip_path: false
        plugins:
          - name: rate-limiting
            config:
              minute: 20
              hour: 100
              policy: local
          - name: cors
            config:
              origins:
                - "*"
              methods:
                - GET
                - POST
                - PUT
                - DELETE
                - PATCH
              headers:
                - Authorization
                - Content-Type
              credentials: true

  - name: task-service
    url: http://task-service:3000
    protocol: grpc
    host: task-service
    port: 50052
    routes:
      - name: task-routes
        paths:
          - /api/v1/tasks
        methods:
          - GET
          - POST
          - PUT
          - DELETE
          - PATCH
        strip_path: false
        plugins:
          - name: jwt
            config:
              claims_to_verify:
                - exp
                - nbf
              secret: false
              uri_param_names:
                - jwt
              key_claim_name: kid
              maximum_expiration: 3600
              run_on_preflight: true
          - name: rate-limiting
            config:
              minute: 100
              hour: 1000
              policy: local
          - name: request-transformer
            config:
              add:
                headers:
                  - X-Service-Name:task-service
                  - X-Request-Id:{uuid}
          - name: correlation-id
            config:
              header_name: X-Correlation-Id
              generator: uuid
              echo_downstream: true

  - name: project-service
    url: http://project-service:3000
    protocol: grpc
    host: project-service
    port: 50053
    routes:
      - name: project-routes
        paths:
          - /api/v1/projects
        methods:
          - GET
          - POST
          - PUT
          - DELETE
        strip_path: false
        plugins:
          - name: jwt
            config:
              claims_to_verify:
                - exp
                - nbf
          - name: rate-limiting
            config:
              minute: 50
              hour: 500
          - name: acl
            config:
              whitelist:
                - admin
                - manager

  - name: search-service
    url: http://search-service:3000
    protocol: grpc
    host: search-service
    port: 50054
    routes:
      - name: search-routes
        paths:
          - /api/v1/search
        methods:
          - GET
          - POST
        strip_path: false
        plugins:
          - name: jwt
          - name: rate-limiting
            config:
              minute: 30
              hour: 300
          - name: request-size-limiting
            config:
              allowed_payload_size: 1
              size_unit: megabytes

  - name: audit-service
    url: http://audit-service:3000
    protocol: grpc
    host: audit-service
    port: 50055
    routes:
      - name: audit-routes
        paths:
          - /api/v1/audit
        methods:
          - GET
        strip_path: false
        plugins:
          - name: jwt
          - name: acl
            config:
              whitelist:
                - admin
                - auditor

upstreams:
  - name: task-service-upstream
    algorithm: least-connections
    healthchecks:
      active:
        type: http
        http_path: /health
        healthy:
          interval: 10
          successes: 3
        unhealthy:
          interval: 5
          http_failures: 3
      passive:
        type: http
        healthy:
          http_statuses:
            - 200
            - 201
            - 204
          successes: 3
        unhealthy:
          http_statuses:
            - 429
            - 500
            - 503
          http_failures: 3
    targets:
      - target: task-service-1:3000
        weight: 100
      - target: task-service-2:3000
        weight: 100
      - target: task-service-3:3000
        weight: 100

plugins:
  - name: ip-restriction
    config:
      whitelist:
        - 10.0.0.0/8
        - 172.16.0.0/12
        - 192.168.0.0/16
  - name: bot-detection
  - name: request-termination
    config:
      status_code: 503
      message: "Service Unavailable"
      trigger: "maintenance_mode"
```

---

## SECTION 7: CACHING STRATEGY

### 7.1 Redis Cache Architecture

```mermaid
graph TB
    subgraph "Redis Cache Layer"
        subgraph "Cache Tiers"
            T1[L1: Application Cache<br/>TTL: 60s<br/>Size: 500MB]
            T2[L2: Redis Cache<br/>TTL: 300s<br/>Size: 5GB]
            T3[L3: CDN Cache<br/>TTL: 600s<br/>Size: Unlimited]
        end

        subgraph "Cache Patterns"
            P1[Cache-Aside<br/>Read: Check cache first<br/>Write: Update DB + Invalidate cache]
            P2[Write-Through<br/>Write: Update DB + Cache simultaneously]
            P3[Write-Behind<br/>Write: Update cache, async DB write]
        end

        subgraph "Cache Data"
            C1[Session Data<br/>Key: session:{userId}<br/>TTL: 3600s]
            C2[Task Lists<br/>Key: tasks:project:{projectId}:page:{page}<br/>TTL: 120s]
            C3[User Profile<br/>Key: user:{userId}:profile<br/>TTL: 600s]
            C4[Rate Limits<br/>Key: ratelimit:{userId}:{endpoint}<br/>TTL: 60s]
            C5[Project Members<br/>Key: project:{projectId}:members<br/>TTL: 300s]
            C6[Task Counts<br/>Key: stats:project:{projectId}:{status}<br/>TTL: 180s]
            C7[Search Results<br/>Key: search:{query}:{filters}<br/>TTL: 60s]
        end

        subgraph "Cache Operations"
            O1[GET: O(1) lookup]
            O2[SET: O(1) write]
            O3[DEL: O(1) delete]
            O4[EXPIRE: Set TTL]
            O5[SCAN: Pattern matching]
            O6[Pipeline: Batch operations]
        end
    end

    subgraph "Cache Invalidation"
        I1[Event-Driven Invalidation<br/>On: task.created, task.updated, task.deleted]
        I2[TTL Expiration<br/>Automatic after configured time]
        I3[Manual Invalidation<br/>Admin API endpoint]
        I4[Pattern Invalidation<br/>SCAN + DEL pattern]
    end

    Application --> T1
    T1 -->|"miss"| T2
    T2 -->|"miss"| Database
    Database -->|"write"| I1
    I1 -->|"invalidate"| T1
    I1 -->|"invalidate"| T2
```

### 7.2 Cache Implementation Code

```typescript
// src/infrastructure/cache/redis-cache.service.ts
import { Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';

interface CacheOptions {
  ttl?: number;
  prefix?: string;
  compress?: boolean;
}

@Injectable()
export class RedisCacheService {
  private readonly logger = new Logger(RedisCacheService.name);
  private readonly client: Redis;
  private readonly defaultTTL = 300; // 5 minutes
  private readonly prefix = 'tp:'; // Task Planner prefix

  constructor(private configService: ConfigService) {
    this.client = new Redis({
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      password: this.configService.get<string>('REDIS_PASSWORD'),
      db: this.configService.get<number>('REDIS_DB', 0),
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        this.logger.warn(`Redis reconnecting in ${delay}ms (attempt ${times})`);
        return delay;
      },
      enableReadyCheck: true,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    this.client.on('connect', () => {
      this.logger.log('Connected to Redis');
    });

    this.client.on('error', (error) => {
      this.logger.error(`Redis error: ${error.message}`, error.stack);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.client.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }

  private buildKey(key: string, prefix?: string): string {
    const p = prefix || this.prefix;
    return `${p}${key}`;
  }

  async get<T>(key: string, options?: CacheOptions): Promise<T | null> {
    try {
      const fullKey = this.buildKey(key, options?.prefix);
      const start = Date.now();
      const value = await this.client.get(fullKey);
      const duration = Date.now() - start;

      if (value === null) {
        this.logger.debug(`Cache MISS for key: ${fullKey} (${duration}ms)`);
        return null;
      }

      this.logger.debug(`Cache HIT for key: ${fullKey} (${duration}ms)`);

      if (options?.compress) {
        const decompressed = await this.decompress(value);
        return JSON.parse(decompressed);
      }

      return JSON.parse(value);
    } catch (error) {
      this.logger.error(`Error getting cache key ${key}: ${error.message}`);
      return null;
    }
  }

  async set<T>(
    key: string,
    value: T,
    options?: CacheOptions,
  ): Promise<void> {
    try {
      const fullKey = this.buildKey(key, options?.prefix);
      const ttl = options?.ttl || this.defaultTTL;
      const serialized = JSON.stringify(value);

      const data = options?.compress
        ? await this.compress(serialized)
        : serialized;

      await this.client.setex(fullKey, ttl, data);
      this.logger.debug(`Cache SET for key: ${fullKey} (TTL: ${ttl}s)`);
    } catch (error) {
      this.logger.error(`Error setting cache key ${key}: ${error.message}`);
    }
  }

  async delete(key: string, options?: CacheOptions): Promise<void> {
    try {
      const fullKey = this.buildKey(key, options?.prefix);
      await this.client.del(fullKey);
      this.logger.debug(`Cache DELETE for key: ${fullKey}`);
    } catch (error) {
      this.logger.error(`Error deleting cache key ${key}: ${error.message}`);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const fullPattern = this.buildKey(pattern);
      let cursor = '0';
      let deletedCount = 0;

      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          'MATCH',
          fullPattern,
          'COUNT',
          100,
        );
        cursor = nextCursor;

        if (keys.length > 0) {
          await this.client.del(...keys);
          deletedCount += keys.length;
        }
      } while (cursor !== '0');

      this.logger.log(`Cache invalidated ${deletedCount} keys for pattern: ${pattern}`);
    } catch (error) {
      this.logger.error(`Error invalidating pattern ${pattern}: ${error.message}`);
    }
  }

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: CacheOptions,
  ): Promise<T> {
    const cached = await this.get<T>(key, options);
    if (cached !== null) {
      return cached;
    }

    const value = await fetcher();
    await this.set(key, value, options);
    return value;
  }

  async exists(key: string, options?: CacheOptions): Promise<boolean> {
    try {
      const fullKey = this.buildKey(key, options?.prefix);
      const result = await this.client.exists(fullKey);
      return result === 1;
    } catch (error) {
      this.logger.error(`Error checking cache key ${key}: ${error.message}`);
      return false;
    }
  }

  async increment(key: string, by: number = 1, ttl?: number): Promise<number> {
    try {
      const fullKey = this.buildKey(key);
      const value = await this.client.incrby(fullKey, by);

      if (ttl) {
        await this.client.expire(fullKey, ttl);
      }

      return value;
    } catch (error) {
      this.logger.error(`Error incrementing cache key ${key}: ${error.message}`);
      return 0;
    }
  }

  async pipeline(operations: Array<{ type: string; key: string; value?: unknown }>): Promise<void> {
    try {
      const pipeline = this.client.pipeline();

      for (const op of operations) {
        const fullKey = this.buildKey(op.key);
        switch (op.type) {
          case 'get':
            pipeline.get(fullKey);
            break;
          case 'set':
            pipeline.setex(fullKey, this.defaultTTL, JSON.stringify(op.value));
            break;
          case 'del':
            pipeline.del(fullKey);
            break;
          default:
            this.logger.warn(`Unknown pipeline operation: ${op.type}`);
        }
      }

      await pipeline.exec();
    } catch (error) {
      this.logger.error(`Error executing pipeline: ${error.message}`);
    }
  }

  private async compress(data: string): Promise<string> {
    // In production, use zlib or snappy compression
    return data;
  }

  private async decompress(data: string): Promise<string> {
    // In production, use zlib or snappy decompression
    return data;
  }
}
```

---

## SECTION 8: IDEMPOTENT PROCESSING RULES

### 8.1 Idempotency Key Architecture

```typescript
// src/infrastructure/idempotency/idempotency.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IdempotencyRecord } from './idempotency.entity';
import { RedisCacheService } from '../cache/redis-cache.service';
import { v4 as uuidv4, validate as isUUID } from 'uuid';

interface IdempotencyOptions {
  ttl?: number; // Time-to-live in seconds (default: 86400 = 24 hours)
  scope?: string; // Scope for the idempotency key (e.g., 'task', 'project')
  maxRetries?: number; // Maximum number of retry attempts
}

@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);
  private readonly defaultTTL = 86400; // 24 hours
  private readonly maxRetries = 3;

  constructor(
    @InjectRepository(IdempotencyRecord)
    private readonly idempotencyRepository: Repository<IdempotencyRecord>,
    private readonly cacheService: RedisCacheService,
  ) {}

  /**
   * Validates and processes an idempotent request
   * Returns the cached response if the key was already processed
   */
  async processIdempotent<T>(
    idempotencyKey: string,
    processor: () => Promise<T>,
    options?: IdempotencyOptions,
  ): Promise<{ data: T; isCached: boolean }> {
    // Validate idempotency key format
    if (!this.isValidIdempotencyKey(idempotencyKey)) {
      throw new Error('Invalid idempotency key format');
    }

    // Check if already processed (fast path via Redis)
    const cachedResponse = await this.getCachedResponse<T>(idempotencyKey);
    if (cachedResponse !== null) {
      this.logger.debug(`Idempotency HIT for key: ${idempotencyKey}`);
      return { data: cachedResponse, isCached: true };
    }

    // Acquire distributed lock to prevent concurrent processing
    const lockKey = `idempotency:lock:${idempotencyKey}`;
    const lockAcquired = await this.acquireLock(lockKey, 30); // 30 second lock

    if (!lockAcquired) {
      // Wait for the other process to complete
      await this.waitForProcessing(idempotencyKey, 5000); // 5 second timeout
      const retryResponse = await this.getCachedResponse<T>(idempotencyKey);
      if (retryResponse !== null) {
        return { data: retryResponse, isCached: true };
      }
      throw new Error('Concurrent processing detected, retry later');
    }

    try {
      // Double-check after acquiring lock
      const doubleCheck = await this.getCachedResponse<T>(idempotencyKey);
      if (doubleCheck !== null) {
        return { data: doubleCheck, isCached: true };
      }

      // Try database check (slow path for persistence)
      const existingRecord = await this.findByIdempotencyKey(idempotencyKey);
      if (existingRecord) {
        // Cache the response for future fast lookups
        await this.cacheResponse(idempotencyKey, existingRecord.response, options);
        return { data: existingRecord.response as T, isCached: true };
      }

      // Process the request
      const result = await this.executeWithRetry(processor, options);

      // Store the result
      await this.storeResult(idempotencyKey, result, options);

      // Cache the response
      await this.cacheResponse(idempotencyKey, result, options);

      return { data: result, isCached: false };
    } finally {
      // Release the lock
      await this.releaseLock(lockKey);
    }
  }

  /**
   * Generates a new idempotency key
   */
  generateIdempotencyKey(scope?: string): string {
    const uuid = uuidv4();
    return scope ? `${scope}:${uuid}` : uuid;
  }

  /**
   * Validates the format of an idempotency key
   */
  private isValidIdempotencyKey(key: string): boolean {
    // Accept UUID v4 or scope:UUID format
    const parts = key.split(':');
    const lastPart = parts[parts.length - 1];
    return isUUID(lastPart) && parts.length <= 2;
  }

  /**
   * Gets cached response from Redis
   */
  private async getCachedResponse<T>(key: string): Promise<T | null> {
    try {
      const cacheKey = `idempotency:response:${key}`;
      return await this.cacheService.get<T>(cacheKey);
    } catch (error) {
      this.logger.error(`Error getting cached response: ${error.message}`);
      return null;
    }
  }

  /**
   * Caches the response in Redis
   */
  private async cacheResponse<T>(
    key: string,
    response: T,
    options?: IdempotencyOptions,
  ): Promise<void> {
    try {
      const cacheKey = `idempotency:response:${key}`;
      const ttl = options?.ttl || this.defaultTTL;
      await this.cacheService.set(cacheKey, response, { ttl });
    } catch (error) {
      this.logger.error(`Error caching response: ${error.message}`);
    }
  }

  /**
   * Acquires a distributed lock using Redis
   */
  private async acquireLock(
    lockKey: string,
    ttl: number,
  ): Promise<boolean> {
    try {
      const result = await this.cacheService.set(
        lockKey,
        'locked',
        { ttl },
      );
      return true;
    } catch (error) {
      this.logger.error(`Error acquiring lock: ${error.message}`);
      return false;
    }
  }

  /**
   * Releases a distributed lock
   */
  private async releaseLock(lockKey: string): Promise<void> {
    try {
      await this.cacheService.delete(lockKey);
    } catch (error) {
      this.logger.error(`Error releasing lock: ${error.message}`);
    }
  }

  /**
   * Waits for another process to complete
   */
  private async waitForProcessing(
    key: string,
    timeout: number,
  ): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const response = await this.getCachedResponse(key);
      if (response !== null) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('Timeout waiting for processing');
  }

  /**
   * Executes the processor with retry logic
   */
  private async executeWithRetry<T>(
    processor: () => Promise<T>,
    options?: IdempotencyOptions,
  ): Promise<T> {
    const maxRetries = options?.maxRetries || this.maxRetries;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await processor();
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(
          `Processor attempt ${attempt}/${maxRetries} failed: ${error.message}`,
        );

        if (attempt < maxRetries) {
          // Exponential backoff
          const delay = Math.pow(2, attempt) * 100;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('Processor failed after all retries');
  }

  /**
   * Finds an existing idempotency record in the database
   */
  private async findByIdempotencyKey(
    key: string,
  ): Promise<IdempotencyRecord | null> {
    try {
      return await this.idempotencyRepository.findOne({
        where: { idempotencyKey: key },
      });
    } catch (error) {
      this.logger.error(`Error finding idempotency record: ${error.message}`);
      return null;
    }
  }

  /**
   * Stores the result in the database
   */
  private async storeResult<T>(
    key: string,
    response: T,
    options?: IdempotencyOptions,
  ): Promise<void> {
    try {
      const record = this.idempotencyRepository.create({
        idempotencyKey: key,
        response: response as Record<string, unknown>,
        scope: options?.scope || 'global',
        expiresAt: new Date(
          Date.now() + (options?.ttl || this.defaultTTL) * 1000,
        ),
      });

      await this.idempotencyRepository.save(record);
    } catch (error) {
      this.logger.error(`Error storing idempotency record: ${error.message}`);
      throw error;
    }
  }

  /**
   * Cleans up expired idempotency records
   */
  async cleanupExpiredRecords(): Promise<number> {
    try {
      const result = await this.idempotencyRepository
        .createQueryBuilder()
        .delete()
        .where('expiresAt < :now', { now: new Date() })
        .execute();

      this.logger.log(`Cleaned up ${result.affected} expired idempotency records`);
      return result.affected || 0;
    } catch (error) {
      this.logger.error(`Error cleaning up expired records: ${error.message}`);
      return 0;
    }
  }
}
```

### 8.2 Idempotency Entity

```typescript
// src/infrastructure/idempotency/idempotency.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('idempotency_records')
@Index(['idempotencyKey'], { unique: true })
@Index(['expiresAt'])
export class IdempotencyRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 255 })
  idempotencyKey: string;

  @Column({ name: 'response', type: 'jsonb', nullable: true })
  response: Record<string, unknown>;

  @Column({ name: 'scope', type: 'varchar', length: 50, default: 'global' })
  scope: string;

  @Column({ name: 'expires_at', type: 'timestamp with time zone' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

---

## SECTION 9: ERROR BOUNDARIES AND RESILIENCE PATTERNS

### 9.1 Circuit Breaker Implementation

```typescript
// src/infrastructure/resilience/circuit-breaker.ts
import { Logger } from '@nestjs/common';

enum CircuitState {
  CLOSED = 'CLOSED',       // Normal operation
  OPEN = 'OPEN',           // Failing, reject requests
  HALF_OPEN = 'HALF_OPEN', // Testing if service recovered
}

interface CircuitBreakerOptions {
  failureThreshold: number;     // Number of failures to open circuit
  successThreshold: number;     // Number of successes to close circuit
  timeout: number;              // Time in ms to wait before half-open
  resetTimeout: number;         // Time in ms to reset counters
}

export class CircuitBreaker {
  private readonly logger = new Logger(CircuitBreaker.name);
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime: number | null = null;
  private nextAttemptTime: number | null = null;

  private readonly options: CircuitBreakerOptions = {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 30000,      // 30 seconds
    resetTimeout: 60000,  // 1 minute
  };

  constructor(options?: Partial<CircuitBreakerOptions>) {
    if (options) {
      this.options = { ...this.options, ...options };
    }
  }

  async call<T>(
    action: () => Promise<T>,
    fallback?: () => Promise<T>,
  ): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (this.shouldAttemptReset()) {
        this.state = CircuitState.HALF_OPEN;
        this.logger.log('Circuit breaker entering HALF_OPEN state');
      } else {
        this.logger.warn('Circuit breaker OPEN, rejecting request');
        if (fallback) {
          return fallback();
        }
        throw new Error('Circuit breaker is open');
      }
    }

    try {
      const result = await action();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      if (fallback) {
        return fallback();
      }
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.lastFailureTime = null;

    if (this.state === CircuitState.HALF_OPEN) {
      this.successCount++;
      if (this.successCount >= this.options.successThreshold) {
        this.state = CircuitState.CLOSED;
        this.successCount = 0;
        this.logger.log('Circuit breaker CLOSED after successful recovery');
      }
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    this.successCount = 0;

    if (
      this.state === CircuitState.HALF_OPEN ||
      this.failureCount >= this.options.failureThreshold
    ) {
      this.state = CircuitState.OPEN;
      this.nextAttemptTime = Date.now() + this.options.timeout;
      this.logger.warn(
        `Circuit breaker OPEN after ${this.failureCount} failures`,
      );
    }
  }

  private shouldAttemptReset(): boolean {
    if (this.nextAttemptTime === null) {
      return false;
    }
    return Date.now() >= this.nextAttemptTime;
  }

  getState(): CircuitState {
    return this.state;
  }

  getMetrics(): {
    state: CircuitState;
    failureCount: number;
    successCount: number;
    lastFailureTime: number | null;
  } {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
    };
  }

  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = null;
    this.nextAttemptTime = null;
    this.logger.log('Circuit breaker manually reset');
  }
}
```

### 9.2 Bulkhead Pattern Implementation

```typescript
// src/infrastructure/resilience/bulkhead.ts
import { Logger } from '@nestjs/common';

interface BulkheadOptions {
  maxConcurrent: number;    // Maximum concurrent requests
  maxQueueSize: number;     // Maximum queue size
  queueTimeout: number;     // Timeout for queue wait in ms
}

export class Bulkhead {
  private readonly logger = new Logger(Bulkhead.name);
  private activeCount = 0;
  private queue: Array<{
    resolve: (value: unknown) => void;
    reject: (reason: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  private readonly options: BulkheadOptions = {
    maxConcurrent: 10,
    maxQueueSize: 100,
    queueTimeout: 30000, // 30 seconds
  };

  constructor(options?: Partial<BulkheadOptions>) {
    if (options) {
      this.options = { ...this.options, ...options };
    }
  }

  async execute<T>(action: () => Promise<T>): Promise<T> {
    if (this.activeCount < this.options.maxConcurrent) {
      return this.runAction(action);
    }

    if (this.queue.length >= this.options.maxQueueSize) {
      throw new Error('Bulkhead queue is full');
    }

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.removeFromQueue(entry);
        reject(new Error('Bulkhead queue timeout'));
      }, this.options.queueTimeout);

      const entry = {
        resolve: resolve as (value: unknown) => void,
        reject,
        timer,
      };

      this.queue.push(entry);
      this.logger.debug(
        `Request queued. Active: ${this.activeCount}, Queue: ${this.queue.length}`,
      );
    });
  }

  private async runAction<T>(action: () => Promise<T>): Promise<T> {
    this.activeCount++;
    try {
      const result = await action();
      return result;
    } finally {
      this.activeCount--;
      this.processQueue();
    }
  }

  private processQueue(): void {
    if (this.queue.length > 0 && this.activeCount < this.options.maxConcurrent) {
      const entry = this.queue.shift();
      if (entry) {
        clearTimeout(entry.timer);
        this.activeCount++;
        entry.resolve(this.runAction(async () => {}));
      }
    }
  }

  private removeFromQueue(entry: {
    resolve: (value: unknown) => void;
    reject: (reason: Error) => void;
    timer: NodeJS.Timeout;
  }): void {
    const index = this.queue.indexOf(entry);
    if (index > -1) {
      this.queue.splice(index, 1);
    }
  }

  getMetrics(): {
    activeCount: number;
    queueSize: number;
    maxConcurrent: number;
    maxQueueSize: number;
  } {
    return {
      activeCount: this.activeCount,
      queueSize: this.queue.length,
      maxConcurrent: this.options.maxConcurrent,
      maxQueueSize: this.options.maxQueueSize,
    };
  }
}
```

---

## SECTION 10: DATABASE SCHEMA AND MIGRATIONS

### 10.1 Complete PostgreSQL Schema

```sql
-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum types
CREATE TYPE user_role AS ENUM ('admin', 'manager', 'developer', 'viewer');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'in_review', 'done', 'archived');
CREATE TYPE project_status AS ENUM ('active', 'archived', 'completed');
CREATE TYPE notification_type AS ENUM ('email', 'push', 'webhook', 'in_app');

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(500),
    role user_role NOT NULL DEFAULT 'developer',
    is_active BOOLEAN NOT NULL DEFAULT true,
    email_verified BOOLEAN NOT NULL DEFAULT false,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_role ON users(role) WHERE deleted_at IS NULL;

-- Projects table
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    status project_status NOT NULL DEFAULT 'active',
    owner_id UUID NOT NULL REFERENCES users(id),
    deadline TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_projects_owner ON projects(owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_status ON projects(status) WHERE deleted_at IS NULL;

-- Project members junction table
CREATE TABLE project_members (
    project_id UUID NOT NULL REFERENCES projects(id),
    user_id UUID NOT NULL REFERENCES users(id),
    role user_role NOT NULL DEFAULT 'developer',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, user_id)
);

CREATE INDEX idx_project_members_user ON project_members(user_id);

-- Tags table
CREATE TABLE tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL,
    color VARCHAR(7) NOT NULL DEFAULT '#3498db',
    project_id UUID NOT NULL REFERENCES projects(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(name, project_id)
);

CREATE INDEX idx_tags_project ON tags(project_id);

-- Tasks table
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    priority task_priority NOT NULL DEFAULT 'medium',
    status task_status NOT NULL DEFAULT 'todo',
    project_id UUID NOT NULL REFERENCES projects(id),
    assignee_id UUID REFERENCES users(id),
    creator_id UUID NOT NULL REFERENCES users(id),
    parent_task_id UUID REFERENCES tasks(id),
    due_date TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    estimated_hours NUMERIC(6,2),
    actual_hours NUMERIC(6,2),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_tasks_project ON tasks(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_status ON tasks(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_due_date ON tasks(due_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_parent ON tasks(parent_task_id);
CREATE INDEX idx_tasks_priority_status ON tasks(priority, status) WHERE deleted_at IS NULL;

-- Task tags junction table
CREATE TABLE task_tags (
    task_id UUID NOT NULL REFERENCES tasks(id),
    tag_id UUID NOT NULL REFERENCES tags(id),
    PRIMARY KEY (task_id, tag_id)
);

-- Comments table
CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES tasks(id),
    author_id UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    is_edited BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_comments_task ON comments(task_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_author ON comments(author_id) WHERE deleted_at IS NULL;

-- Attachments table
CREATE TABLE attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES tasks(id),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    file_name VARCHAR(255) NOT NULL,
    file_url VARCHAR(1000) NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attachments_task ON attachments(task_id);

-- Audit logs table
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL,
    previous_state JSONB,
    new_state JSONB,
    actor


**Automated Action:** Wrote 5 files to /tmp/atom-builds/atom_7