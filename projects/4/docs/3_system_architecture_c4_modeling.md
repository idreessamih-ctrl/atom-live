# PHASE 3: SYSTEM ARCHITECTURE & C4 MODELING - CollabDoc

## ARCHITECTURAL DECISION RECORD (ADR)

### ADR-001: Hybrid Microservices Architecture
**Decision:** Implement a hybrid architecture combining microservices for collaboration and monolith for document management
**Rationale:** CRDT operations require tight coupling for consistency; document CRUD benefits from service independence
**Consequences:** Eventual consistency between services; requires saga pattern for distributed transactions

### ADR-002: Event-Driven Communication Spine
**Decision:** Use Redis Pub/Sub as primary event bus with NATS for cross-service events
**Rationale:** Sub-millisecond latency for WebSocket events; NATS provides durable delivery guarantees
**Consequences:** Must implement dead letter queues and retry policies

### ADR-003: CQRS for Version History
**Decision:** Separate write-optimized CRDT storage from read-optimized version snapshots
**Rationale:** CRDT operations are append-only; version diffs require query optimization
**Consequences:** Eventual consistency between write and read models

---

## C4 MODEL - CONTEXT DIAGRAM (Level 1)

```mermaid
C4Context
  title System Context diagram for CollabDoc Real-time Collaborative Markdown Editor

  Person(engineer, "Software Engineer", "User who edits documents collaboratively")
  Person(techWriter, "Technical Writer", "User managing documentation")
  Person(admin, "System Admin", "User managing infrastructure and monitoring")

  System_Boundary(collabdoc, "CollabDoc System") {
    System(collabCore, "CollabDoc Core", "Real-time MD editor with CRDT sync")
    System(webApp, "Web Application", "React SPA with CodeMirror 6")
    System(apiGateway, "API Gateway", "Authentication and request routing")
  }

  System_Ext(github, "GitHub OAuth", "External authentication provider")
  System_Ext(smtp, "SMTP Server", "Email notifications service")
  System_Ext(prometheus, "Prometheus", "Monitoring and alerting")
  System_Ext(grafana, "Grafana", "Metrics visualization")
  System_Ext(s3, "S3-Compatible Storage", "Document exports and backups")

  Rel(engineer, webApp, "Uses", "HTTPS/WSS")
  Rel(techWriter, webApp, "Uses", "HTTPS/WSS")
  Rel(admin, collabCore, "Configures", "SSH/API")
  Rel(webApp, apiGateway, "API Calls", "REST/WebSocket")
  Rel(apiGateway, github, "OAuth Flow", "HTTPS")
  Rel(collabCore, smtp, "Sends emails", "SMTP")
  Rel(collabCore, prometheus, "Exports metrics", "HTTP")
  Rel(prometheus, grafana, "Data source", "HTTP")
  Rel(collabCore, s3, "Stores exports", "S3 API")

  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

---

## C4 MODEL - CONTAINER DIAGRAM (Level 2)

```mermaid
C4Container
  title Container diagram for CollabDoc Real-time Collaborative Markdown Editor

  Person(engineer, "Software Engineer", "User who edits documents collaboratively")
  Person(techWriter, "Technical Writer", "User managing documentation")

  System_Boundary(collabdoc, "CollabDoc System") {
    Container(reactApp, "React SPA", "TypeScript, React 18", "Provides CodeMirror 6 editor, remote cursor presence, and document management UI")
    Container(apiGateway, "API Gateway", "Node.js, Express, Traefik", "Routes requests, handles authentication, rate limiting")
    
    Container_Boundary(services, "Microservices Cluster") {
      Container(authService, "Auth Service", "Node.js, Passport.js", "JWT generation, OAuth flow, session management")
      Container(docService, "Document Service", "Node.js, Express", "CRUD operations for documents and versions")
      Container(collabService, "Collaboration Service", "Node.js, Socket.io", "WebSocket management, CRDT sync, presence tracking")
      Container(exportService, "Export Service", "Node.js, Puppeteer", "PDF/HTML generation from markdown")
    }

    ContainerDb(postgres, "PostgreSQL", "PostgreSQL 16", "Document storage, version history, user profiles")
    ContainerDb(redis, "Redis Cluster", "Redis 7", "Session store, pub/sub for cross-instance sync, rate limiting")
    ContainerDb(mongodb, "MongoDB", "MongoDB 7", "CRDT operation logs, real-time state snapshots")
  }

  System_Ext(github, "GitHub OAuth", "External authentication provider")
  System_Ext(s3, "S3-Compatible Storage", "Document exports and backups")

  Rel(engineer, reactApp, "Uses", "HTTPS/WSS")
  Rel(techWriter, reactApp, "Uses", "HTTPS/WSS")
  Rel(reactApp, apiGateway, "API Calls", "REST/WebSocket")
  Rel(apiGateway, authService, "Auth requests", "gRPC")
  Rel(apiGateway, docService, "Document CRUD", "gRPC")
  Rel(apiGateway, collabService, "WebSocket upgrade", "HTTP")
  Rel(apiGateway, exportService, "Export requests", "gRPC")
  
  Rel(authService, postgres, "Read/Write", "SQL")
  Rel(docService, postgres, "Read/Write", "SQL")
  Rel(collabService, mongodb, "Read/Write", "MongoDB protocol")
  Rel(collabService, redis, "Pub/Sub, Caching", "Redis protocol")
  Rel(authService, github, "OAuth", "HTTPS")
  Rel(exportService, s3, "Store exports", "S3 API")

  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

---

## C4 MODEL - COMPONENT DIAGRAM (Level 3)

```mermaid
C4Component
  title Component diagram for CollabDoc Collaboration Service

  Container_Boundary(collabService, "Collaboration Service") {
    Component(wsManager, "WebSocket Manager", "Socket.io", "Manages WebSocket connections, room membership, heartbeat")
    Component(yjsSync, "Yjs Synchronization Engine", "y-websocket", "CRDT state sync, awareness protocol, document updates")
    Component(presenceTracker, "Presence Tracker", "Custom", "Tracks user cursors, selections, online status")
    Component(roomManager, "Room Manager", "Custom", "Room creation, member management, access control")
    Component(redisPubSub, "Redis Pub/Sub Client", "ioredis", "Cross-instance event propagation, state broadcasting")
    Component(metricsCollector, "Metrics Collector", "prom-client", "Prometheus metrics, latency tracking, connection stats")
    
    ComponentDb(mongodbOps, "MongoDB Operations", "Mongoose", "CRDT operation persistence, state snapshots")
    ComponentDb(redisCache, "Redis Cache", "ioredis", "Active sessions, room state, user presence")
  }

  Container_Boundary(documentService, "Document Service") {
    Component(docCRUD, "Document CRUD", "Express Router", "Create, read, update, delete documents")
    Component(versionManager, "Version Manager", "Custom", "Snapshot creation, diff computation, rollback")
    Component(collabIntegrator, "Collaboration Integrator", "Custom", "Coordinates with collab service for real-time edits")
    Component(accessController, "Access Controller", "Custom", "Permission checks, role-based access")
    
    ComponentDb(postgresOps, "PostgreSQL Operations", "TypeORM", "Document metadata, version history, user permissions")
  }

  Rel(wsManager, yjsSync, "Forwards updates", "Internal")
  Rel(wsManager, presenceTracker, "Updates presence", "Internal")
  Rel(yjsSync, mongodbOps, "Persists operations", "Mongoose")
  Rel(yjsSync, redisPubSub, "Broadcasts state", "Redis")
  Rel(presenceTracker, redisCache, "Caches presence", "ioredis")
  Rel(roomManager, redisCache, "Stores room state", "ioredis")
  Rel(roomManager, accessController, "Validates access", "gRPC")
  Rel(metricsCollector, yjsSync, "Collects latency metrics", "Internal")
  Rel(docCRUD, postgresOps, "CRUD operations", "TypeORM")
  Rel(versionManager, postgresOps, "Version history", "TypeORM")
  Rel(collabIntegrator, yjsSync, "Syncs document state", "Internal")

  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

---

## C4 MODEL - CODE DIAGRAM (Level 4)

```mermaid
classDiagram
  class Document {
    +UUID id
    +String title
    +String content
    +String ownerId
    +DateTime createdAt
    +DateTime updatedAt
    +DocumentStatus status
    +create()
    +update()
    +delete()
    +getVersion()
  }

  class User {
    +UUID id
    +String email
    +String username
    +String avatarUrl
    +AuthProvider provider
    +DateTime lastLogin
    +authenticate()
    +getPermissions()
    +updateProfile()
  }

  class Room {
    +UUID id
    +UUID documentId
    +String name
    +RoomAccess access
    +Map~UUID, User~ members
    +DateTime createdAt
    +join()
    +leave()
    +broadcast()
    +getMembers()
  }

  class CRDTOperation {
    +UUID id
    +UUID documentId
    +UUID userId
    +String operationType
    +Object payload
    +BigInt timestamp
    +apply()
    +merge()
    +resolve()
  }

  class YjsDocument {
    +Uint8Array stateVector
    +Y.Doc ydoc
    +Map~String, Y.Text~ sharedTypes
    +applyUpdate()
    +encodeStateAsUpdate()
    +getAwarenessState()
  }

  class Version {
    +UUID id
    +UUID documentId
    +Int versionNumber
    +String snapshot
    +String diff
    +DateTime createdAt
    +createSnapshot()
    +computeDiff()
    +restore()
  }

  class PresenceState {
    +UUID userId
    +Position cursorPosition
    +Position selectionStart
    +Position selectionEnd
    +String color
    +DateTime lastSeen
    +update()
    +broadcast()
  }

  class WebSocketConnection {
    +String socketId
    +UUID userId
    +UUID roomId
    +DateTime connectedAt
    +Boolean isAlive
    +send()
    +disconnect()
    +ping()
  }

  Document "1" --> "*" Version : has history
  Document "1" --> "*" CRDTOperation : has operations
  Document "1" --> "1" YjsDocument : current state
  Room "1" --> "1" Document : contains
  Room "*" --> "*" User : has members
  User "1" --> "*" PresenceState : has presence
  WebSocketConnection "1" --> "1" User : belongs to
  WebSocketConnection "1" --> "1" Room : in room
  YjsDocument "1" --> "*" CRDTOperation : applies
  Version "1" --> "1" Document : snapshot of
```

---

## COMPLETE IMPLEMENTATION CODE

### 1. Core Domain Entities (TypeScript)

```typescript
// src/domain/entities/Document.ts
import { v4 as uuidv4 } from 'uuid';
import { User } from './User';
import { Version } from './Version';
import { CRDTOperation } from './CRDTOperation';

export enum DocumentStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
  DELETED = 'DELETED'
}

export interface DocumentProperties {
  id?: string;
  title: string;
  content: string;
  ownerId: string;
  status?: DocumentStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Document {
  public readonly id: string;
  public title: string;
  public content: string;
  public readonly ownerId: string;
  public status: DocumentStatus;
  public readonly createdAt: Date;
  public updatedAt: Date;
  private versions: Version[] = [];
  private operations: CRDTOperation[] = [];

  constructor(props: DocumentProperties) {
    this.id = props.id || uuidv4();
    this.title = this.validateTitle(props.title);
    this.content = props.content;
    this.ownerId = props.ownerId;
    this.status = props.status || DocumentStatus.ACTIVE;
    this.createdAt = props.createdAt || new Date();
    this.updatedAt = props.updatedAt || new Date();
  }

  private validateTitle(title: string): string {
    if (!title || title.trim().length === 0) {
      throw new Error('Document title cannot be empty');
    }
    if (title.length > 255) {
      throw new Error('Document title cannot exceed 255 characters');
    }
    return title.trim();
  }

  public updateContent(newContent: string, userId: string): void {
    if (this.status === DocumentStatus.DELETED) {
      throw new Error('Cannot update a deleted document');
    }
    this.content = newContent;
    this.updatedAt = new Date();
    this.createVersion(userId);
  }

  private createVersion(userId: string): void {
    const version = new Version({
      documentId: this.id,
      snapshot: this.content,
      createdBy: userId
    });
    this.versions.push(version);
  }

  public addOperation(operation: CRDTOperation): void {
    this.operations.push(operation);
    this.updatedAt = new Date();
  }

  public getLatestVersion(): Version | null {
    if (this.versions.length === 0) return null;
    return this.versions[this.versions.length - 1];
  }

  public getVersionHistory(): Version[] {
    return [...this.versions];
  }

  public toJSON(): object {
    return {
      id: this.id,
      title: this.title,
      content: this.content,
      ownerId: this.ownerId,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      versionCount: this.versions.length
    };
  }
}

// src/domain/entities/User.ts
import { v4 as uuidv4 } from 'uuid';

export enum AuthProvider {
  GITHUB = 'GITHUB',
  GOOGLE = 'GOOGLE',
  EMAIL = 'EMAIL'
}

export interface UserProperties {
  id?: string;
  email: string;
  username: string;
  avatarUrl?: string;
  provider: AuthProvider;
  providerId?: string;
  lastLogin?: Date;
}

export class User {
  public readonly id: string;
  public email: string;
  public username: string;
  public avatarUrl: string;
  public readonly provider: AuthProvider;
  public readonly providerId: string | null;
  public lastLogin: Date;

  constructor(props: UserProperties) {
    this.id = props.id || uuidv4();
    this.email = this.validateEmail(props.email);
    this.username = this.validateUsername(props.username);
    this.avatarUrl = props.avatarUrl || '';
    this.provider = props.provider;
    this.providerId = props.providerId || null;
    this.lastLogin = props.lastLogin || new Date();
  }

  private validateEmail(email: string): string {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error('Invalid email format');
    }
    return email.toLowerCase();
  }

  private validateUsername(username: string): string {
    if (!username || username.trim().length < 3) {
      throw new Error('Username must be at least 3 characters');
    }
    if (username.length > 50) {
      throw new Error('Username cannot exceed 50 characters');
    }
    const usernameRegex = /^[a-zA-Z0-9_-]+$/;
    if (!usernameRegex.test(username)) {
      throw new Error('Username can only contain letters, numbers, underscores, and hyphens');
    }
    return username.trim();
  }

  public updateLoginTimestamp(): void {
    this.lastLogin = new Date();
  }

  public toJSON(): object {
    return {
      id: this.id,
      email: this.email,
      username: this.username,
      avatarUrl: this.avatarUrl,
      provider: this.provider,
      lastLogin: this.lastLogin
    };
  }
}

// src/domain/entities/Room.ts
import { v4 as uuidv4 } from 'uuid';
import { User } from './User';

export enum RoomAccess {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
  INVITE_ONLY = 'INVITE_ONLY'
}

export interface RoomProperties {
  id?: string;
  documentId: string;
  name: string;
  access?: RoomAccess;
  createdBy?: string;
  createdAt?: Date;
}

export class Room {
  public readonly id: string;
  public readonly documentId: string;
  public name: string;
  public access: RoomAccess;
  public readonly createdBy: string;
  public readonly createdAt: Date;
  private members: Map<string, User> = new Map();

  constructor(props: RoomProperties) {
    this.id = props.id || uuidv4();
    this.documentId = props.documentId;
    this.name = this.validateName(props.name);
    this.access = props.access || RoomAccess.PRIVATE;
    this.createdBy = props.createdBy || '';
    this.createdAt = props.createdAt || new Date();
  }

  private validateName(name: string): string {
    if (!name || name.trim().length === 0) {
      throw new Error('Room name cannot be empty');
    }
    if (name.length > 100) {
      throw new Error('Room name cannot exceed 100 characters');
    }
    return name.trim();
  }

  public join(user: User): void {
    if (this.members.has(user.id)) {
      throw new Error('User is already in the room');
    }
    if (this.access === RoomAccess.INVITE_ONLY && !this.isInvited(user.id)) {
      throw new Error('User is not invited to this room');
    }
    this.members.set(user.id, user);
  }

  public leave(userId: string): void {
    if (!this.members.has(userId)) {
      throw new Error('User is not in the room');
    }
    this.members.delete(userId);
  }

  public getMember(userId: string): User | undefined {
    return this.members.get(userId);
  }

  public getMembers(): User[] {
    return Array.from(this.members.values());
  }

  public getMemberCount(): number {
    return this.members.size;
  }

  public isMember(userId: string): boolean {
    return this.members.has(userId);
  }

  private isInvited(userId: string): boolean {
    // Logic for checking invitations
    return false;
  }

  public toJSON(): object {
    return {
      id: this.id,
      documentId: this.documentId,
      name: this.name,
      access: this.access,
      createdBy: this.createdBy,
      createdAt: this.createdAt,
      memberCount: this.members.size
    };
  }
}

// src/domain/entities/CRDTOperation.ts
import { v4 as uuidv4 } from 'uuid';

export enum OperationType {
  INSERT = 'INSERT',
  DELETE = 'DELETE',
  FORMAT = 'FORMAT',
  REPLACE = 'REPLACE'
}

export interface CRDTOperationProperties {
  id?: string;
  documentId: string;
  userId: string;
  operationType: OperationType;
  payload: object;
  timestamp?: number;
  vectorClock?: Map<string, number>;
}

export class CRDTOperation {
  public readonly id: string;
  public readonly documentId: string;
  public readonly userId: string;
  public readonly operationType: OperationType;
  public readonly payload: object;
  public readonly timestamp: number;
  public readonly vectorClock: Map<string, number>;

  constructor(props: CRDTOperationProperties) {
    this.id = props.id || uuidv4();
    this.documentId = props.documentId;
    this.userId = props.userId;
    this.operationType = props.operationType;
    this.payload = this.validatePayload(props.operationType, props.payload);
    this.timestamp = props.timestamp || Date.now();
    this.vectorClock = props.vectorClock || new Map();
  }

  private validatePayload(type: OperationType, payload: object): object {
    switch (type) {
      case OperationType.INSERT:
        if (!('position' in payload) || !('text' in payload)) {
          throw new Error('Insert operation requires position and text');
        }
        break;
      case OperationType.DELETE:
        if (!('position' in payload) || !('length' in payload)) {
          throw new Error('Delete operation requires position and length');
        }
        break;
      case OperationType.REPLACE:
        if (!('position' in payload) || !('text' in payload)) {
          throw new Error('Replace operation requires position and text');
        }
        break;
    }
    return payload;
  }

  public merge(other: CRDTOperation): CRDTOperation | null {
    // CRDT merge logic - returns null if operations are concurrent
    if (this.timestamp < other.timestamp) {
      return other;
    } else if (this.timestamp > other.timestamp) {
      return this;
    }
    return null;
  }

  public toJSON(): object {
    return {
      id: this.id,
      documentId: this.documentId,
      userId: this.userId,
      operationType: this.operationType,
      payload: this.payload,
      timestamp: this.timestamp,
      vectorClock: Object.fromEntries(this.vectorClock)
    };
  }
}

// src/domain/entities/Version.ts
import { v4 as uuidv4 } from 'uuid';

export interface VersionProperties {
  id?: string;
  documentId: string;
  versionNumber?: number;
  snapshot: string;
  diff?: string;
  createdBy: string;
  createdAt?: Date;
}

export class Version {
  public readonly id: string;
  public readonly documentId: string;
  public readonly versionNumber: number;
  public readonly snapshot: string;
  public readonly diff: string;
  public readonly createdBy: string;
  public readonly createdAt: Date;

  constructor(props: VersionProperties) {
    this.id = props.id || uuidv4();
    this.documentId = props.documentId;
    this.versionNumber = props.versionNumber || 1;
    this.snapshot = props.snapshot;
    this.diff = props.diff || '';
    this.createdBy = props.createdBy;
    this.createdAt = props.createdAt || new Date();
  }

  public computeDiff(previousSnapshot: string): string {
    // Simple diff computation - in production use a proper diff library
    const prevLines = previousSnapshot.split('\n');
    const currLines = this.snapshot.split('\n');
    
    let diff = '';
    for (let i = 0; i < Math.max(prevLines.length, currLines.length); i++) {
      if (prevLines[i] !== currLines[i]) {
        diff += `Line ${i + 1}: ${prevLines[i] || ''} -> ${currLines[i] || ''}\n`;
      }
    }
    
    this.diff = diff;
    return diff;
  }

  public toJSON(): object {
    return {
      id: this.id,
      documentId: this.documentId,
      versionNumber: this.versionNumber,
      snapshot: this.snapshot.substring(0, 100) + '...', // Truncated for display
      diff: this.diff,
      createdBy: this.createdBy,
      createdAt: this.createdAt
    };
  }
}
```

### 2. Yjs Synchronization Engine

```typescript
// src/collaboration/YjsSyncEngine.ts
import * as Y from 'yjs';
import { v4 as uuidv4 } from 'uuid';
import { EventEmitter } from 'events';
import { CRDTOperation, OperationType } from '../domain/entities/CRDTOperation';
import { PresenceState } from '../domain/entities/PresenceState';

export interface SyncEvent {
  type: 'update' | 'awareness' | 'sync' | 'disconnect';
  documentId: string;
  userId: string;
  payload: object;
}

export class YjsSyncEngine extends EventEmitter {
  private documents: Map<string, Y.Doc> = new Map();
  private awarenessStates: Map<string, Map<string, PresenceState>> = new Map();
  private syncIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    super();
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.on('update', this.handleUpdate.bind(this));
    this.on('awareness', this.handleAwareness.bind(this));
    this.on('sync', this.handleSync.bind(this));
  }

  public createDocument(documentId: string): Y.Doc {
    if (this.documents.has(documentId)) {
      throw new Error(`Document ${documentId} already exists`);
    }

    const ydoc = new Y.Doc();
    
    // Initialize shared types
    const text = ydoc.getText('content');
    const metadata = ydoc.getMap('metadata');
    
    ydoc.on('update', (update: Uint8Array, origin: any) => {
      this.emit('update', {
        type: 'update',
        documentId,
        userId: origin?.userId || 'system',
        payload: {
          update: Array.from(update),
          origin: origin?.id || 'system'
        }
      });
    });

    this.documents.set(documentId, ydoc);
    this.awarenessStates.set(documentId, new Map());

    // Set up periodic sync
    const interval = setInterval(() => {
      this.emit('sync', {
        type: 'sync',
        documentId,
        userId: 'system',
        payload: {
          stateVector: Array.from(Y.encodeStateVector(ydoc))
        }
      });
    }, 5000);

    this.syncIntervals.set(documentId, interval);

    return ydoc;
  }

  public getDocument(documentId: string): Y.Doc | null {
    return this.documents.get(documentId) || null;
  }

  public applyUpdate(documentId: string, update: Uint8Array, userId: string): void {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) {
      throw new Error(`Document ${documentId} not found`);
    }

    try {
      Y.applyUpdate(ydoc, update, { userId });
    } catch (error) {
      console.error(`Failed to apply update to document ${documentId}:`, error);
      throw error;
    }
  }

  public encodeStateAsUpdate(documentId: string): Uint8Array {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) {
      throw new Error(`Document ${documentId} not found`);
    }

    return Y.encodeStateAsUpdate(ydoc);
  }

  public getText(documentId: string): string {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) {
      throw new Error(`Document ${documentId} not found`);
    }

    return ydoc.getText('content').toString();
  }

  public setText(documentId: string, text: string, userId: string): void {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) {
      throw new Error(`Document ${documentId} not found`);
    }

    const ytext = ydoc.getText('content');
    ytext.delete(0, ytext.length);
    ytext.insert(0, text);
  }

  public updatePresence(documentId: string, userId: string, presence: PresenceState): void {
    const states = this.awarenessStates.get(documentId);
    if (!states) {
      throw new Error(`Document ${documentId} not found`);
    }

    states.set(userId, presence);
    
    this.emit('awareness', {
      type: 'awareness',
      documentId,
      userId,
      payload: presence.toJSON()
    });
  }

  public getPresence(documentId: string): Map<string, PresenceState> {
    const states = this.awarenessStates.get(documentId);
    if (!states) {
      throw new Error(`Document ${documentId} not found`);
    }

    return new Map(states);
  }

  public removeUser(documentId: string, userId: string): void {
    const states = this.awarenessStates.get(documentId);
    if (states) {
      states.delete(userId);
    }
  }

  public getStateVector(documentId: string): Uint8Array {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) {
      throw new Error(`Document ${documentId} not found`);
    }

    return Y.encodeStateVector(ydoc);
  }

  public mergeUpdates(documentId: string, updates: Uint8Array[]): void {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) {
      throw new Error(`Document ${documentId} not found`);
    }

    for (const update of updates) {
      Y.applyUpdate(ydoc, update);
    }
  }

  public destroyDocument(documentId: string): void {
    const interval = this.syncIntervals.get(documentId);
    if (interval) {
      clearInterval(interval);
      this.syncIntervals.delete(documentId);
    }

    const ydoc = this.documents.get(documentId);
    if (ydoc) {
      ydoc.destroy();
      this.documents.delete(documentId);
    }

    this.awarenessStates.delete(documentId);
  }

  private handleUpdate(event: SyncEvent): void {
    // Broadcast update to all connected clients in the room
    this.emit('broadcast', event);
  }

  private handleAwareness(event: SyncEvent): void {
    // Broadcast awareness changes to all clients
    this.emit('broadcast', event);
  }

  private handleSync(event: SyncEvent): void {
    // Send state vector to connected clients for sync
    this.emit('sync-request', event);
  }

  public getMetrics(): object {
    return {
      activeDocuments: this.documents.size,
      activeUsers: Array.from(this.awarenessStates.values())
        .reduce((acc, states) => acc + states.size, 0),
      syncIntervals: this.syncIntervals.size
    };
  }
}

// src/collaboration/PresenceState.ts
export interface Position {
  line: number;
  ch: number;
}

export interface PresenceStateProperties {
  userId: string;
  cursorPosition: Position;
  selectionStart: Position;
  selectionEnd: Position;
  color: string;
  lastSeen?: Date;
}

export class PresenceState {
  public readonly userId: string;
  public cursorPosition: Position;
  public selectionStart: Position;
  public selectionEnd: Position;
  public color: string;
  public lastSeen: Date;

  constructor(props: PresenceStateProperties) {
    this.userId = props.userId;
    this.cursorPosition = props.cursorPosition;
    this.selectionStart = props.selectionStart;
    this.selectionEnd = props.selectionEnd;
    this.color = props.color;
    this.lastSeen = props.lastSeen || new Date();
  }

  public update(position: Position, selection: { start: Position; end: Position }): void {
    this.cursorPosition = position;
    this.selectionStart = selection.start;
    this.selectionEnd = selection.end;
    this.lastSeen = new Date();
  }

  public isActive(timeout: number = 30000): boolean {
    return Date.now() - this.lastSeen.getTime() < timeout;
  }

  public toJSON(): object {
    return {
      userId: this.userId,
      cursorPosition: this.cursorPosition,
      selectionStart: this.selectionStart,
      selectionEnd: this.selectionEnd,
      color: this.color,
      lastSeen: this.lastSeen.toISOString()
    };
  }
}
```

### 3. WebSocket Manager with Socket.io

```typescript
// src/websocket/WebSocketManager.ts
import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { verify } from 'jsonwebtoken';
import { YjsSyncEngine } from '../collaboration/YjsSyncEngine';
import { Room } from '../domain/entities/Room';
import { User } from '../domain/entities/User';
import { PresenceState } from '../collaboration/PresenceState';
import { RedisClient } from '../infrastructure/RedisClient';

export interface WebSocketConfig {
  cors: {
    origin: string[];
    methods: string[];
    credentials: boolean;
  };
  pingTimeout: number;
  pingInterval: number;
  maxHttpBufferSize: number;
}

export class WebSocketManager {
  private io: SocketIOServer;
  private syncEngine: YjsSyncEngine;
  private redisClient: RedisClient;
  private rooms: Map<string, Room> = new Map();
  private userSockets: Map<string, Set<string>> = new Map();
  private socketUsers: Map<string, string> = new Map();
  private readonly JWT_SECRET: string;

  constructor(
    httpServer: HTTPServer,
    config: WebSocketConfig,
    syncEngine: YjsSyncEngine,
    redisClient: RedisClient
  ) {
    this.io = new SocketIOServer(httpServer, config);
    this.syncEngine = syncEngine;
    this.redisClient = redisClient;
    this.JWT_SECRET = process.env.JWT_SECRET || 'default-secret';

    this.setupMiddleware();
    this.setupConnectionHandlers();
  }

  private setupMiddleware(): void {
    this.io.use(async (socket: Socket, next: (err?: Error) => void) => {
      try {
        const token = socket.handshake.auth.token || 
                     socket.handshake.query.token as string;
        
        if (!token) {
          return next(new Error('Authentication required'));
        }

        const decoded = verify(token, this.JWT_SECRET) as { userId: string; email: string };
        
        // Attach user info to socket
        (socket as any).userId = decoded.userId;
        (socket as any).email = decoded.email;
        
        next();
      } catch (error) {
        next(new Error('Invalid authentication token'));
      }
    });
  }

  private setupConnectionHandlers(): void {
    this.io.on('connection', (socket: Socket) => {
      const userId = (socket as any).userId;
      
      console.log(`User ${userId} connected with socket ${socket.id}`);
      
      // Track socket-user mapping
      this.trackUserSocket(userId, socket.id);
      
      // Handle room operations
      socket.on('room:join', (data: { roomId: string; documentId: string }) => {
        this.handleJoinRoom(socket, data);
      });
      
      socket.on('room:leave', () => {
        this.handleLeaveRoom(socket);
      });
      
      // Handle document operations
      socket.on('document:update', (data: { documentId: string; update: Uint8Array }) => {
        this.handleDocumentUpdate(socket, data);
      });
      
      socket.on('document:sync', (data: { documentId: string }) => {
        this.handleDocumentSync(socket, data);
      });
      
      // Handle presence
      socket.on('presence:update', (data: { 
        documentId: string; 
        position: { line: number; ch: number };
        selection: { start: { line: number; ch: number }; end: { line: number; ch: number } };
      }) => {
        this.handlePresenceUpdate(socket, data);
      });
      
      // Handle disconnection
      socket.on('disconnect', () => {
        this.handleDisconnection(socket);
      });
      
      // Error handling
      socket.on('error', (error: Error) => {
        console.error(`Socket error for user ${userId}:`, error);
        socket.emit('error', { message: 'Internal server error' });
      });
    });
  }

  private trackUserSocket(userId: string, socketId: string): void {
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(socketId);
    this.socketUsers.set(socketId, userId);
  }

  private async handleJoinRoom(socket: Socket, data: { roomId: string; documentId: string }): Promise<void> {
    try {
      const userId = (socket as any).userId;
      const { roomId, documentId } = data;
      
      // Check if room exists, if not create it
      if (!this.rooms.has(roomId)) {
        const room = new Room({
          id: roomId,
          documentId,
          name: `Room-${roomId.substring(0, 8)}`
        });
        this.rooms.set(roomId, room);
      }
      
      const room = this.rooms.get(roomId)!;
      
      // Create user object
      const user = new User({
        id: userId,
        email: (socket as any).email,
        username: (socket as any).email.split('@')[0],
        provider: User.prototype.constructor as any
      });
      
      // Join the room
      room.join(user);
      socket.join(roomId);
      
      // Ensure Yjs document exists
      try {
        this.syncEngine.getDocument(documentId);
      } catch {
        this.syncEngine.createDocument(documentId);
      }
      
      // Get current document state
      const stateVector = this.syncEngine.getStateVector(documentId);
      const currentText = this.syncEngine.getText(documentId);
      
      // Send join confirmation with initial state
      socket.emit('room:joined', {
        roomId,
        documentId,
        members: room.getMembers().map(m => m.toJSON()),
        currentText,
        stateVector: Array.from(stateVector)
      });
      
      // Broadcast to other members
      socket.to(roomId).emit('room:member-joined', {
        userId,
        memberCount: room.getMemberCount()
      });
      
      // Store in Redis for cross-instance sync
      await this.redisClient.publish('room:member-joined', {
        roomId,
        userId,
        timestamp: Date.now()
      });
      
    } catch (error) {
      console.error('Error joining room:', error);
      socket.emit('error', { message: 'Failed to join room' });
    }
  }

  private async handleLeaveRoom(socket: Socket): Promise<void> {
    try {
      const userId = (socket as any).userId;
      const rooms = Array.from(socket.rooms);
      
      for (const roomId of rooms) {
        if (roomId !== socket.id) {
          const room = this.rooms.get(roomId);
          if (room) {
            room.leave(userId);
            this.syncEngine.removeUser(room.documentId, userId);
            
            socket.to(roomId).emit('room:member-left', {
              userId,
              memberCount: room.getMemberCount()
            });
            
            // Clean up empty rooms
            if (room.getMemberCount() === 0) {
              this.rooms.delete(roomId);
              this.syncEngine.destroyDocument(room.documentId);
            }
          }
        }
      }
      
      socket.leaveAll();
      
    } catch (error) {
      console.error('Error leaving room:', error);
    }
  }

  private async handleDocumentUpdate(socket: Socket, data: { documentId: string; update: Uint8Array }): Promise<void> {
    try {
      const userId = (socket as any).userId;
      const { documentId, update } = data;
      
      // Apply update to Yjs document
      this.syncEngine.applyUpdate(documentId, update, userId);
      
      // Broadcast update to all other clients in the room
      socket.to(documentId).emit('document:updated', {
        userId,
        update: Array.from(update),
        timestamp: Date.now()
      });
      
      // Publish to Redis for cross-instance sync
      await this.redisClient.publish('document:update', {
        documentId,
        userId,
        update: Array.from(update),
        timestamp: Date.now()
      });
      
    } catch (error) {
      console.error('Error applying document update:', error);
      socket.emit('error', { message: 'Failed to apply update' });
    }
  }

  private async handleDocumentSync(socket: Socket, data: { documentId: string }): Promise<void> {
    try {
      const { documentId } = data;
      
      // Get current state
      const stateVector = this.syncEngine.getStateVector(documentId);
      const update = this.syncEngine.encodeStateAsUpdate(documentId);
      
      socket.emit('document:sync-complete', {
        documentId,
        stateVector: Array.from(stateVector),
        update: Array.from(update)
      });
      
    } catch (error) {
      console.error('Error syncing document:', error);
      socket.emit('error', { message: 'Failed to sync document' });
    }
  }

  private async handlePresenceUpdate(socket: Socket, data: {
    documentId: string;
    position: { line: number; ch: number };
    selection: { start: { line: number; ch: number }; end: { line: number; ch: number } };
  }): Promise<void> {
    try {
      const userId = (socket as any).userId;
      const { documentId, position, selection } = data;
      
      // Create presence state
      const presence = new PresenceState({
        userId,
        cursorPosition: position,
        selectionStart: selection.start,
        selectionEnd: selection.end,
        color: this.getUserColor(userId)
      });
      
      // Update presence in sync engine
      this.syncEngine.updatePresence(documentId, userId, presence);
      
      // Broadcast presence to other clients
      socket.to(documentId).emit('presence:updated', {
        userId,
        presence: presence.toJSON()
      });
      
    } catch (error) {
      console.error('Error updating presence:', error);
    }
  }

  private handleDisconnection(socket: Socket): void {
    const userId = (socket as any).userId;
    
    // Remove socket tracking
    this.socketUsers.delete(socket.id);
    const userSockets = this.userSockets.get(userId);
    if (userSockets) {
      userSockets.delete(socket.id);
      if (userSockets.size === 0) {
        this.userSockets.delete(userId);
      }
    }
    
    // Handle room cleanup
    this.handleLeaveRoom(socket);
    
    console.log(`User ${userId} disconnected`);
  }

  private getUserColor(userId: string): string {
    // Generate consistent color based on user ID
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', 
      '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
      '#BB8FCE', '#85C1E9', '#F0B27A', '#82E0AA'
    ];
    
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = ((hash << 5) - hash) + userId.charCodeAt(i);
      hash |= 0;
    }
    
    return colors[Math.abs(hash) % colors.length];
  }

  public getMetrics(): object {
    return {
      connectedClients: this.io.engine.clientsCount,
      activeRooms: this.rooms.size,
      activeUsers: this.userSockets.size,
      totalSockets: this.socketUsers.size
    };
  }

  public async shutdown(): Promise<void> {
    // Clean up all rooms
    for (const [roomId, room] of this.rooms) {
      this.syncEngine.destroyDocument(room.documentId);
    }
    
    this.rooms.clear();
    this.userSockets.clear();
    this.socketUsers.clear();
    
    // Close Socket.io server
    await new Promise<void>((resolve) => {
      this.io.close(() => resolve());
    });
  }
}
```

### 4. Redis Pub/Sub Implementation

```typescript
// src/infrastructure/RedisClient.ts
import Redis from 'ioredis';
import { EventEmitter } from 'events';

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
  enableAutoPipelining?: boolean;
  maxRetriesPerRequest?: number;
  retryStrategy?: (times: number) => number | null;
}

export class RedisClient extends EventEmitter {
  private publisher: Redis;
  private subscriber: Redis;
  private config: RedisConfig;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private readonly MAX_RECONNECT_ATTEMPTS = 10;
  private readonly RECONNECT_DELAY = 1000;

  constructor(config: RedisConfig) {
    super();
    this.config = {
      ...config,
      retryStrategy: (times: number) => {
        if (times > this.MAX_RECONNECT_ATTEMPTS) {
          console.error('Max Redis reconnection attempts reached');
          return null;
        }
        return Math.min(times * this.RECONNECT_DELAY, 30000);
      }
    };
    
    this.publisher = new Redis(this.config);
    this.subscriber = new Redis(this.config);
    
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.publisher.on('connect', () => {
      console.log('Redis publisher connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connected');
    });

    this.publisher.on('error', (error: Error) => {
      console.error('Redis publisher error:', error);
      this.emit('error', error);
    });

    this.subscriber.on('connect', () => {
      console.log('Redis subscriber connected');
    });

    this.subscriber.on('error', (error: Error) => {
      console.error('Redis subscriber error:', error);
      this.emit('error', error);
    });

    this.subscriber.on('message', (channel: string, message: string) => {
      try {
        const parsed = JSON.parse(message);
        this.emit('message', { channel, data: parsed });
        this.emit(channel, parsed);
      } catch (error) {
        console.error('Error parsing Redis message:', error);
      }
    });
  }

  public async connect(): Promise<void> {
    try {
      await Promise.all([
        this.publisher.connect(),
        this.subscriber.connect()
      ]);
    } catch (error) {
      console.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  public async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.publisher.setex(key, ttl, serialized);
      } else {
        await this.publisher.set(key, serialized);
      }
    } catch (error) {
      console.error(`Redis SET error for key ${key}:`, error);
      throw error;
    }
  }

  public async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.publisher.get(key);
      if (value) {
        return JSON.parse(value) as T;
      }
      return null;
    } catch (error) {
      console.error(`Redis GET error for key ${key}:`, error);
      throw error;
    }
  }

  public async delete(key: string): Promise<void> {
    try {
      await this.publisher.del(key);
    } catch (error) {
      console.error(`Redis DEL error for key ${key}:`, error);
      throw error;
    }
  }

  public async publish(channel: string, message: any): Promise<void> {
    try {
      const serialized = JSON.stringify(message);
      await this.publisher.publish(channel, serialized);
    } catch (error) {
      console.error(`Redis PUBLISH error for channel ${channel}:`, error);
      throw error;
    }
  }

  public async subscribe(channel: string): Promise<void> {
    try {
      await this.subscriber.subscribe(channel);
      console.log(`Subscribed to Redis channel: ${channel}`);
    } catch (error) {
      console.error(`Redis SUBSCRIBE error for channel ${channel}:`, error);
      throw error;
    }
  }

  public async unsubscribe(channel: string): Promise<void> {
    try {
      await this.subscriber.unsubscribe(channel);
    } catch (error) {
      console.error(`Redis UNSUBSCRIBE error for channel ${channel}:`, error);
      throw error;
    }
  }

  public async setHash(key: string, field: string, value: any): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.publisher.hset(key, field, serialized);
    } catch (error) {
      console.error(`Redis HSET error for key ${key}:`, error);
      throw error;
    }
  }

  public async getHash<T>(key: string, field: string): Promise<T | null> {
    try {
      const value = await this.publisher.hget(key, field);
      if (value) {
        return JSON.parse(value) as T;
      }
      return null;
    } catch (error) {
      console.error(`Redis HGET error for key ${key}:`, error);
      throw error;
    }
  }

  public async getAllHash<T>(key: string): Promise<Record<string, T> | null> {
    try {
      const result = await this.publisher.hgetall(key);
      if (result) {
        const parsed: Record<string, T> = {};
        for (const [field, value] of Object.entries(result)) {
          parsed[field] = JSON.parse(value) as T;
        }
        return parsed;
      }
      return null;
    } catch (error) {
      console.error(`Redis HGETALL error for key ${key}:`, error);
      throw error;
    }
  }

  public async addToSet(key: string, value: any): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.publisher.sadd(key, serialized);
    } catch (error) {
      console.error(`Redis SADD error for key ${key}:`, error);
      throw error;
    }
  }

  public async getSetMembers<T>(key: string): Promise<T[]> {
    try {
      const members = await this.publisher.smembers(key);
      return members.map(member => JSON.parse(member) as T);
    } catch (error) {
      console.error(`Redis SMEMBERS error for key ${key}:`, error);
      throw error;
    }
  }

  public async removeFromSet(key: string, value: any): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.publisher.srem(key, serialized);
    } catch (error) {
      console.error(`Redis SREM error for key ${key}:`, error);
      throw error;
    }
  }

  public async increment(key: string, by: number = 1): Promise<number> {
    try {
      return await this.publisher.incrby(key, by);
    } catch (error) {
      console.error(`Redis INCR error for key ${key}:`, error);
      throw error;
    }
  }

  public async expire(key: string, ttl: number): Promise<void> {
    try {
      await this.publisher.expire(key, ttl);
    } catch (error) {
      console.error(`Redis EXPIRE error for key ${key}:`, error);
      throw error;
    }
  }

  public async exists(key: string): Promise<boolean> {
    try {
      const result = await this.publisher.exists(key);
      return result === 1;
    } catch (error) {
      console.error(`Redis EXISTS error for key ${key}:`, error);
      return false;
    }
  }

  public async flushAll(): Promise<void> {
    try {
      await this.publisher.flushall();
    } catch (error) {
      console.error('Redis FLUSHALL error:', error);
      throw error;
    }
  }

  public async ping(): Promise<boolean> {
    try {
      const result = await this.publisher.ping();
      return result === 'PONG';
    } catch (error) {
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await Promise.all([
        this.publisher.quit(),
        this.subscriber.quit()
      ]);
      this.isConnected = false;
      console.log('Redis connections closed');
    } catch (error) {
      console.error('Error disconnecting Redis:', error);
      throw error;
    }
  }

  public getStatus(): object {
    return {
      connected: this.isConnected,
      publisherStatus: this.publisher.status,
      subscriberStatus: this.subscriber.status,
      reconnectAttempts: this.reconnectAttempts
    };
  }
}
```

### 5. Docker Compose Configuration

```yaml
# docker-compose.yml
version: '3.8'

services:
  # Main Application Service
  collabdoc-api:
    build:
      context: .
      dockerfile: Dockerfile
      target: production
    image: collabdoc/api:latest
    container_name: collabdoc-api
    restart: unless-stopped
    ports:
      - "3000:3000"
      - "3001:3001"  # WebSocket
    environment:
      - NODE_ENV=production
      - PORT=3000
      - WS_PORT=3001
      - JWT_SECRET=${JWT_SECRET}
      - JWT_EXPIRY=24h
      - GITHUB_CLIENT_ID=${GITHUB_CLIENT_ID}
      - GITHUB_CLIENT_SECRET=${GITHUB_CLIENT_SECRET}
      - GITHUB_CALLBACK_URL=${GITHUB_CALLBACK_URL}
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - REDIS_PASSWORD=${REDIS_PASSWORD}
      - POSTGRES_HOST=postgres
      - POSTGRES_PORT=5432
      - POSTGRES_DB=collabdoc
      - POSTGRES_USER=${POSTGRES_USER}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - MONGODB_URI=mongodb://mongo:27017/collabdoc
      - CORS_ORIGIN=${CORS_ORIGIN}
      - LOG_LEVEL=info
      - METRICS_ENABLED=true
    volumes:
      - ./logs:/app/logs
      - ./uploads:/app/uploads
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      mongo:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G
        reservations:
          cpus: '1'
          memory: 1G

  # PostgreSQL Database
  postgres:
    image: postgres:16-alpine
    container_name: collabdoc-postgres
    restart: unless-stopped
    environment:
      - POSTGRES_DB=collabdoc
      - POSTGRES_USER=${POSTGRES_USER}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - PGDATA=/var/lib/postgresql/data/pgdata
    ports:
      - "5432:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./scripts/init-db.sql:/docker-entrypoint-initdb.d/init-db.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d collabdoc"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G
        reservations:
          cpus: '1'
          memory: 1G

  # Redis Cache & Pub/Sub
  redis:
    image: redis:7-alpine
    container_name: collabdoc-redis
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "--raw", "incr", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M

  # MongoDB for CRDT Operations
  mongo:
    image: mongo:7-jammy
    container_name: collabdoc-mongo
    restart: unless-stopped
    environment:
      - MONGO_INITDB_DATABASE=collabdoc
      - MONGO_INITDB_ROOT_USERNAME=${MONGO_USER}
      - MONGO_INITDB_ROOT_PASSWORD=${MONGO_PASSWORD}
    ports:
      - "27017:27017"
    volumes:
      - mongo-data:/data/db
      - ./scripts/init-mongo.js:/docker-entrypoint-initdb.d/init-mongo.js
    healthcheck:
      test: echo 'db.runCommand("ping").ok' | mongosh --quiet
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G
        reservations:
          cpus: '1'
          memory: 1G

  # Prometheus Monitoring
  prometheus:
    image: prom/prometheus:latest
    container_name: collabdoc-prometheus
    restart: unless-stopped
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus-data:/prometheus
    ports:
      - "9090:9090"
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'
      - '--web.enable-lifecycle'
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M

  # Grafana Visualization
  grafana:
    image: grafana/grafana:latest
    container_name: collabdoc-grafana
    restart: unless-stopped
    environment:
      - GF_SECURITY_ADMIN_USER=${GRAFANA_USER}
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
      - GF_INSTALL_PLUGINS=grafana-piechart-panel
    volumes:
      - ./monitoring/grafana/dashboards:/etc/grafana/provisioning/dashboards
      - ./monitoring/grafana/datasources:/etc/grafana/provisioning/datasources
      - grafana-data:/var/lib/grafana
    ports:
      - "3002:3000"
    depends_on:
      - prometheus
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 512M
        reservations:
          cpus: '0.5'
          memory: 256M

  # Nginx Reverse Proxy
  nginx:
    image: nginx:alpine
    container_name: collabdoc-nginx
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
      - ./nginx/logs:/var/log/nginx
    depends_on:
      - collabdoc-api
    networks:
      - collabdoc-network
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 256M
        reservations:
          cpus: '0.25'
          memory: 128M

  # Redis Commander (Development Only)
  redis-commander:
    image: rediscommander/redis-commander:latest
    container_name: collabdoc-redis-commander
    restart: unless-stopped
    environment:
      - REDIS_HOSTS=local:redis:6379:0:${REDIS_PASSWORD}
    ports:
      - "8081:8081"
    depends_on:
      - redis
    networks:
      - collabdoc-network
    profiles:
      - development

volumes:
  postgres-data:
    driver: local
  redis-data:
    driver: local
  mongo-data:
    driver: local
  prometheus-data:
    driver: local
  grafana-data:
    driver: local

networks:
  collabdoc-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
          gateway: 172.20.0.1
```

### 6. Prometheus Monitoring Configuration

```yaml
# monitoring/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
  scrape_timeout: 10s

alerting:
  alertmanagers:
    - static_configs:
        - targets: []
      scheme: http
      timeout: 10s
      api_version: v2

rule_files:
  - "alerts.yml"

scrape_configs:
  - job_name: 'collabdoc-api'
    scrape_interval: 5s
    metrics_path: '/metrics'
    static_configs:
      - targets: ['collabdoc-api:3000']
        labels:
          service: 'collabdoc-api'
          environment: 'production'

  - job_name: 'collabdoc-websocket'
    scrape_interval: 5s
    metrics_path: '/ws-metrics'
    static_configs:
      - targets: ['collabdoc-api:3001']
        labels:
          service: 'collabdoc-websocket'
          environment: 'production'

  - job_name: 'postgres'
    scrape_interval: 10s
    static_configs:
      - targets: ['postgres-exporter:9187']
        labels:
          service: 'postgres'
          environment: 'production'

  - job_name: 'redis'
    scrape_interval: 10s
    static_configs:
      - targets: ['redis-exporter:9121']
        labels:
          service: 'redis'
          environment: 'production'

  - job_name: 'mongodb'
    scrape_interval: 10s
    static_configs:
      - targets: ['mongodb-exporter:9216']
        labels:
          service: 'mongodb'
          environment: 'production'

  - job_name: 'node-exporter'
    scrape_interval: 30s
    static_configs:
      - targets: ['node-exporter:9100']
        labels:
          service: 'infrastructure'
          environment: 'production'

# monitoring/alerts.yml
groups:
  - name: collabdoc_alerts
    rules:
      - alert: HighLatency
        expr: collabdoc_sync_latency_seconds > 0.1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High sync latency detected"
          description: "Sync latency is {{ $value }} seconds for more than 5 minutes"

      - alert: HighErrorRate
        expr: rate(collabdoc_errors_total[5m]) > 0.01
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }} errors per second"

      - alert: LowConnectionCount
        expr: collabdoc_active_connections < 10
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Low number of active connections"
          description: "Only {{ $value }} active connections"

      - alert: MemoryUsage
        expr: (process_resident_memory_bytes / 1024 / 1024) > 1500
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage"
          description: "Memory usage is {{ $value }} MB"

      - alert: RedisDown
        expr: redis_up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Redis is down"
          description: "Redis instance {{ $labels.instance }} is not responding"

      - alert: PostgresDown
        expr: pg_up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "PostgreSQL is down"
          description: "PostgreSQL instance {{ $labels.instance }} is not responding"
```

### 7. Application Entry Point

```typescript
// src/app.ts
import express from 'express';
import { createServer } from 'http';
import { WebSocketManager } from './websocket/WebSocketManager';
import { YjsSyncEngine } from './collaboration/YjsSyncEngine';
import { RedisClient } from './infrastructure/RedisClient';
import { MetricsCollector } from './monitoring/MetricsCollector';
import { AuthService } from './services/AuthService';
import { DocumentService } from './services/DocumentService';
import { ExportService } from './services/ExportService';
import { router as apiRouter } from './routes/api';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { corsMiddleware } from './middleware/cors';
import { loggingMiddleware } from './middleware/logging';

export class CollabDocApplication {
  private app: express.Application;
  private httpServer: import('http').Server;
  private webSocketManager!: WebSocketManager;
  private syncEngine!: YjsSyncEngine;
  private redisClient!: RedisClient;
  private metricsCollector!: MetricsCollector;
  private authService!: AuthService;
  private documentService!: DocumentService;
  private exportService!: ExportService;

  constructor() {
    this.app = express();
    this.httpServer = createServer(this.app);
    
    this.initializeServices();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private async initializeServices(): Promise<void> {
    // Initialize Redis
    this.redisClient = new RedisClient({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      keyPrefix: 'collabdoc:'
    });

    await this.redisClient.connect();

    // Initialize Yjs Sync Engine
    this.syncEngine = new YjsSyncEngine();

    // Initialize Metrics Collector
    this.metricsCollector = new MetricsCollector();

    // Initialize WebSocket Manager
    this.webSocketManager = new WebSocketManager(
      this.httpServer,
      {
        cors: {
          origin: [process.env.CORS_ORIGIN || 'http://localhost:3000'],
          methods: ['GET', 'POST'],
          credentials: true
        },
        pingTimeout: 60000,
        pingInterval: 25000,
        maxHttpBufferSize: 1e6
      },
      this.syncEngine,
      this.redisClient
    );

    // Initialize Services
    this.authService = new AuthService(this.redisClient);
    this.documentService = new DocumentService(this.syncEngine, this.redisClient);
    this.exportService = new ExportService();
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(corsMiddleware);
    this.app.use(rateLimiter);
    
    // Parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
    
    // Logging middleware
    this.app.use(loggingMiddleware);
    
    // Metrics middleware
    this.app.use(this.metricsCollector.getMiddleware());
    
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: process.env.npm_package_version || '1.0.0'
      });
    });
  }

  private setupRoutes(): void {
    // API routes
    this.app.use('/api/v1', apiRouter);
    
    // Metrics endpoint
    this.app.get('/metrics', async (req, res) => {
      const metrics = await this.metricsCollector.getMetrics();
      res.set('Content-Type', 'text/plain');
      res.send(metrics);
    });
    
    // WebSocket metrics
    this.app.get('/ws-metrics', (req, res) => {
      const metrics = this.webSocketManager.getMetrics();
      res.json(metrics);
    });
  }

  private setupErrorHandling(): void {
    this.app.use(errorHandler);
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error: Error) => {
      console.error('Uncaught Exception:', error);
      this.metricsCollector.incrementError('uncaught_exception');
      // Graceful shutdown
      this.shutdown(1);
    });
    
    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason: any) => {
      console.error('Unhandled Rejection:', reason);
      this.metricsCollector.incrementError('unhandled_rejection');
    });
  }

  public async start(): Promise<void> {
    const port = parseInt(process.env.PORT || '3000');
    const wsPort = parseInt(process.env.WS_PORT || '3001');

    try {
      // Start HTTP server
      this.httpServer.listen(port, () => {
        console.log(`CollabDoc API server started on port ${port}`);
        console.log(`WebSocket server available on port ${wsPort}`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        
        // Start metrics collection
        this.metricsCollector.startCollection();
      });

      // Graceful shutdown handler
      process.on('SIGTERM', () => this.shutdown(0));
      process.on('SIGINT', () => this.shutdown(0));

    } catch (error) {
      console.error('Failed to start application:', error);
      process.exit(1);

**Automated Action:** Wrote 7 files to /tmp/atom-builds/atom_4