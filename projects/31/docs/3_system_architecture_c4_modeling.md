# Phase 3: System Architecture & C4 Modeling

## Executive Architecture Overview

This document presents the complete system architecture for the **Inventory Ledger Backend** - a zero-frontend, type-safe inventory management API service. The architecture follows C4 model conventions, providing four levels of abstraction: Context, Container, Component, and Code/Class diagrams.

## 1. C4 Context Diagram (Level 1)

```mermaid
C4Context
    title System Context Diagram - Inventory Ledger Backend

    Person(warehouse_manager, "Warehouse Manager", "Sarah Chen - Operations Manager")
    Person(system_integrator, "System Integrator", "Alex Rodriguez - Backend Developer")
    Person(compliance_officer, "Compliance Officer", "Dr. James Wilson - Regulatory Manager")

    System_Boundary(inventory_system, "Inventory Ledger System") {
        System(inventory_api, "Inventory Ledger API", "Hono + tRPC Backend Service")
    }

    System_Ext(sqlite_db, "SQLite Database", "Local File-based Database")
    System_Ext(external_api, "External Integration", "ERP Systems, WMS, E-commerce")
    System_Ext(monitoring, "Monitoring System", "Health Checks & Metrics")

    Rel(warehouse_manager, inventory_api, "Manages inventory operations", "HTTPS/gRPC")
    Rel(system_integrator, inventory_api, "Integrates with external systems", "HTTPS/gRPC")
    Rel(compliance_officer, inventory_api, "Reviews audit trails", "HTTPS/gRPC")
    Rel(inventory_api, sqlite_db, "Persists data", "SQLite Protocol")
    Rel(inventory_api, external_api, "Webhooks & callbacks", "HTTPS")
    Rel(inventory_api, monitoring, "Exports metrics", "Prometheus/StatsD")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

## 2. C4 Container Diagram (Level 2)

```mermaid
C4Container
    title Container Diagram - Inventory Ledger Backend Architecture

    Person(warehouse_manager, "Warehouse Manager", "Operations personnel")
    Person(system_integrator, "System Integrator", "API consumer")
    Person(compliance_officer, "Compliance Officer", "Audit reviewer")

    System_Boundary(inventory_system, "Inventory Ledger System") {
        Container(api_gateway, "API Gateway", "Hono Middleware", "Rate limiting, auth, logging")
        Container(trpc_router, "tRPC Router", "tRPC + Zod", "Type-safe API endpoints")
        Container(service_layer, "Service Layer", "TypeScript Classes", "Business logic & validation")
        Container(repository_layer, "Repository Layer", "Drizzle ORM", "Data access & persistence")
        Container(db_schema, "Database Schema", "SQLite + Drizzle", "Data modeling & migrations")
        Container(audit_logger, "Audit Logger", "Immutable Log Service", "Event sourcing & audit trails")
        Container(cache_layer, "Cache Layer", "In-Memory Map", "Hot data caching")
        Container(error_handler, "Error Handler", "Global Error Middleware", "Standardized error responses")
    }

    ContainerDb(sqlite_db, "SQLite Database", "File-based SQLite", "Primary data store")
    System_Ext(external_systems, "External Systems", "ERP, WMS, CRM")
    System_Ext(monitoring, "Monitoring Stack", "Health checks, metrics")

    Rel(warehouse_manager, api_gateway, "HTTPS API calls", "REST/gRPC")
    Rel(system_integrator, api_gateway, "HTTPS API calls", "REST/gRPC")
    Rel(compliance_officer, api_gateway, "HTTPS API calls", "REST/gRPC")
    
    Rel(api_gateway, trpc_router, "Forwards requests", "Middleware chain")
    Rel(trpc_router, service_layer, "Invokes business logic", "Function calls")
    Rel(service_layer, repository_layer, "Data operations", "Repository pattern")
    Rel(service_layer, audit_logger, "Logs actions", "Event publishing")
    Rel(repository_layer, db_schema, "ORM operations", "Drizzle queries")
    Rel(db_schema, sqlite_db, "SQL queries", "SQLite protocol")
    Rel(service_layer, cache_layer, "Cache operations", "In-memory Map")
    Rel(audit_logger, sqlite_db, "Persists audit logs", "Direct SQL")
    Rel(error_handler, api_gateway, "Error responses", "Middleware")
    Rel(inventory_system, external_systems, "Webhooks & callbacks", "HTTPS")
    Rel(inventory_system, monitoring, "Metrics export", "Prometheus format")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="2")
```

## 3. C4 Component Diagram (Level 3)

```mermaid
C4Component
    title Component Diagram - Internal Module Structure

    Container_Boundary(api_gateway, "API Gateway Container") {
        Component(rate_limiter, "Rate Limiter", "In-Memory Map", "Request throttling")
        Component(auth_middleware, "Auth Middleware", "API Key Validation", "Request authentication")
        Component(logging_middleware, "Logging Middleware", "Request/Response Logging", "Audit trail")
        Component(cors_middleware, "CORS Middleware", "Cross-Origin Support", "Security")
        Component(compression_middleware, "Compression", "Response Compression", "Performance")
    }

    Container_Boundary(trpc_router, "tRPC Router Container") {
        Component(warehouse_router, "Warehouse Router", "tRPC Procedures", "CRUD operations")
        Component(product_router, "Product Router", "tRPC Procedures", "CRUD operations")
        Component(stock_router, "Stock Router", "tRPC Procedures", "Inventory operations")
        Component(audit_router, "Audit Router", "tRPC Procedures", "Query operations")
        Component(health_router, "Health Router", "tRPC Procedures", "System health")
    }

    Container_Boundary(service_layer, "Service Layer Container") {
        Component(warehouse_service, "Warehouse Service", "Business Logic", "Warehouse operations")
        Component(product_service, "Product Service", "Business Logic", "Product operations")
        Component(stock_service, "Stock Service", "Business Logic", "Inventory management")
        Component(audit_service, "Audit Service", "Business Logic", "Audit trail management")
        Component(validation_service, "Validation Service", "Zod Schemas", "Input validation")
    }

    Container_Boundary(repository_layer, "Repository Layer Container") {
        Component(warehouse_repo, "Warehouse Repository", "Drizzle ORM", "Data access")
        Component(product_repo, "Product Repository", "Drizzle ORM", "Data access")
        Component(stock_repo, "Stock Repository", "Drizzle ORM", "Data access")
        Component(audit_repo, "Audit Repository", "Drizzle ORM", "Data access")
    }

    Container_Boundary(db_schema, "Database Schema Container") {
        Component(warehouse_table, "Warehouse Table", "SQLite Schema", "warehouses")
        Component(product_table, "Product Table", "SQLite Schema", "products")
        Component(stock_table, "Stock Table", "SQLite Schema", "stock_levels")
        Component(audit_table, "Audit Table", "SQLite Schema", "audit_logs")
    }

    Rel(rate_limiter, auth_middleware, "Passes through")
    Rel(auth_middleware, logging_middleware, "Passes through")
    Rel(logging_middleware, cors_middleware, "Passes through")
    Rel(cors_middleware, compression_middleware, "Passes through")
    
    Rel(compression_middleware, warehouse_router, "Routes to")
    Rel(compression_middleware, product_router, "Routes to")
    Rel(compression_middleware, stock_router, "Routes to")
    Rel(compression_middleware, audit_router, "Routes to")
    Rel(compression_middleware, health_router, "Routes to")

    Rel(warehouse_router, warehouse_service, "Invokes")
    Rel(product_router, product_service, "Invokes")
    Rel(stock_router, stock_service, "Invokes")
    Rel(audit_router, audit_service, "Invokes")

    Rel(warehouse_service, validation_service, "Validates")
    Rel(product_service, validation_service, "Validates")
    Rel(stock_service, validation_service, "Validates")

    Rel(warehouse_service, warehouse_repo, "Uses")
    Rel(product_service, product_repo, "Uses")
    Rel(stock_service, stock_repo, "Uses")
    Rel(audit_service, audit_repo, "Uses")

    Rel(warehouse_repo, warehouse_table, "Queries")
    Rel(product_repo, product_table, "Queries")
    Rel(stock_repo, stock_table, "Queries")
    Rel(audit_repo, audit_table, "Queries")

    UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="2")
```

## 4. Code/Class Diagram (Level 4)

```mermaid
classDiagram
    %% Core Domain Entities
    class Warehouse {
        +string id
        +string name
        +string location
        +string status
        +number capacity
        +Date createdAt
        +Date updatedAt
        +create(data: CreateWarehouseDTO): Warehouse
        +update(data: UpdateWarehouseDTO): Warehouse
        +deactivate(): Warehouse
    }

    class Product {
        +string id
        +string sku
        +string name
        +string description
        +string unitOfMeasure
        +number unitCost
        +number unitPrice
        +string category
        +Date createdAt
        +Date updatedAt
        +create(data: CreateProductDTO): Product
        +update(data: UpdateProductDTO): Product
        +calculateMargin(): number
    }

    class StockLevel {
        +string id
        +string warehouseId
        +string productId
        +number quantity
        +number reservedQuantity
        +number availableQuantity
        +number reorderPoint
        +number maximumStock
        +Date lastCountedAt
        +Date createdAt
        +Date updatedAt
        +adjustQuantity(delta: number, reason: string): StockLevel
        +reserveQuantity(quantity: number): StockLevel
        +releaseReservation(quantity: number): StockLevel
        +isLowStock(): boolean
        +isOverstocked(): boolean
    }

    class AuditLog {
        +string id
        +string entityType
        +string entityId
        +string action
        +string performedBy
        +Record~string, unknown~ previousState
        +Record~string, unknown~ newState
        +string ipAddress
        +string userAgent
        +Date createdAt
        +create(data: CreateAuditLogDTO): AuditLog
        +getChanges(): DiffResult
    }

    %% Service Layer
    class WarehouseService {
        +create(data: CreateWarehouseDTO): Warehouse
        +getById(id: string): Warehouse
        +list(filters: WarehouseFilters): Warehouse[]
        +update(id: string, data: UpdateWarehouseDTO): Warehouse
        +delete(id: string): void
        -validateWarehouse(data: unknown): CreateWarehouseDTO
        -validateCapacity(warehouse: Warehouse): boolean
    }

    class ProductService {
        +create(data: CreateProductDTO): Product
        +getById(id: string): Product
        +list(filters: ProductFilters): Product[]
        +update(id: string, data: UpdateProductDTO): Product
        +delete(id: string): void
        -validateProduct(data: unknown): CreateProductDTO
        -checkDuplicateSku(sku: string): boolean
    }

    class StockService {
        +create(data: CreateStockDTO): StockLevel
        +getByWarehouseAndProduct(warehouseId: string, productId: string): StockLevel
        +adjustStock(id: string, delta: number, reason: string): StockLevel
        +transferStock(fromWarehouseId: string, toWarehouseId: string, productId: string, quantity: number): TransferResult
        +getLowStockAlerts(): StockLevel[]
        -validateStockOperation(stock: StockLevel, delta: number): boolean
        -createAuditTrail(stock: StockLevel, action: string): void
    }

    class AuditService {
        +logAction(data: CreateAuditLogDTO): AuditLog
        +getByEntity(entityType: string, entityId: string): AuditLog[]
        +getByDateRange(startDate: Date, endDate: Date): AuditLog[]
        +getRecentActions(limit: number): AuditLog[]
        -validateAuditData(data: unknown): CreateAuditLogDTO
    }

    %% Repository Layer
    class WarehouseRepository {
        +create(data: WarehouseInsert): Warehouse
        +findById(id: string): Warehouse | null
        +findAll(filters?: QueryFilters): Warehouse[]
        +update(id: string, data: WarehouseUpdate): Warehouse
        +delete(id: string): void
        -buildWhereClause(filters: QueryFilters): SQL
    }

    class ProductRepository {
        +create(data: ProductInsert): Product
        +findById(id: string): Product | null
        +findBySku(sku: string): Product | null
        +findAll(filters?: QueryFilters): Product[]
        +update(id: string, data: ProductUpdate): Product
        +delete(id: string): void
        -buildWhereClause(filters: QueryFilters): SQL
    }

    class StockRepository {
        +create(data: StockInsert): StockLevel
        +findById(id: string): StockLevel | null
        +findByWarehouseAndProduct(warehouseId: string, productId: string): StockLevel | null
        +findAll(filters?: QueryFilters): StockLevel[]
        +update(id: string, data: StockUpdate): StockLevel
        +delete(id: string): void
        +getLowStockItems(): StockLevel[]
        -buildWhereClause(filters: QueryFilters): SQL
    }

    class AuditRepository {
        +create(data: AuditInsert): AuditLog
        +findById(id: string): AuditLog | null
        +findByEntity(entityType: string, entityId: string): AuditLog[]
        +findByDateRange(startDate: Date, endDate: Date): AuditLog[]
        +findRecent(limit: number): AuditLog[]
        -buildWhereClause(filters: QueryFilters): SQL
    }

    %% Infrastructure
    class RateLimiter {
        -Map~string, {count: number, resetTime: number}~ store
        +checkLimit(key: string, maxRequests: number, windowMs: number): boolean
        +resetLimit(key: string): void
        -generateKey(ip: string, route: string): string
    }

    class ErrorHandler {
        +handleError(error: Error, c: Context): Response
        -formatError(error: AppError): ErrorResponse
        -logError(error: Error): void
        -determineStatusCode(error: Error): StatusCode
    }

    class ValidationService {
        +validateWarehouse(data: unknown): CreateWarehouseDTO
        +validateProduct(data: unknown): CreateProductDTO
        +validateStock(data: unknown): CreateStockDTO
        +validateAudit(data: unknown): CreateAuditLogDTO
        -parseWithSchema(schema: ZodSchema, data: unknown): ParsedResult
    }

    %% Relationships
    WarehouseService --> WarehouseRepository : uses
    ProductService --> ProductRepository : uses
    StockService --> StockRepository : uses
    AuditService --> AuditRepository : uses
    
    WarehouseService --> ValidationService : uses
    ProductService --> ValidationService : uses
    StockService --> ValidationService : uses
    AuditService --> ValidationService : uses

    StockService --> AuditService : publishes events
    StockService --> WarehouseService : queries warehouses
    StockService --> ProductService : queries products

    WarehouseRepository --> Warehouse : creates/returns
    ProductRepository --> Product : creates/returns
    StockRepository --> StockLevel : creates/returns
    AuditRepository --> AuditLog : creates/returns

    RateLimiter --> ErrorHandler : triggers on limit
    ErrorHandler --> AuditService : logs errors
```

## 5. Complete Implementation Files

### 5.1 Project Structure

```
inventory-ledger-backend/
├── src/
│   ├── config/
│   │   ├── database.ts
│   │   └── env.ts
│   ├── db/
│   │   ├── schema.ts
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── entities/
│   │   ├── warehouse.entity.ts
│   │   ├── product.entity.ts
│   │   ├── stock-level.entity.ts
│   │   └── audit-log.entity.ts
│   ├── services/
│   │   ├── warehouse.service.ts
│   │   ├── product.service.ts
│   │   ├── stock.service.ts
│   │   └── audit.service.ts
│   ├── repositories/
│   │   ├── warehouse.repository.ts
│   │   ├── product.repository.ts
│   │   ├── stock.repository.ts
│   │   └── audit.repository.ts
│   ├── routers/
│   │   ├── warehouse.router.ts
│   │   ├── product.router.ts
│   │   ├── stock.router.ts
│   │   ├── audit.router.ts
│   │   └── health.router.ts
│   ├── middleware/
│   │   ├── rate-limiter.ts
│   │   ├── auth.ts
│   │   ├── error-handler.ts
│   │   └── logging.ts
│   ├── validators/
│   │   ├── warehouse.schema.ts
│   │   ├── product.schema.ts
│   │   ├── stock.schema.ts
│   │   └── audit.schema.ts
│   ├── types/
│   │   ├── index.ts
│   │   └── common.ts
│   ├── utils/
│   │   ├── id-generator.ts
│   │   └── date-utils.ts
│   ├── app.ts
│   └── index.ts
├── package.json
├── tsconfig.json
├── drizzle.config.ts
└── .env
```

### 5.2 Core Configuration Files

**src/config/env.ts**
```typescript
import { z } from 'zod';
import { config } from 'dotenv';

config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().default('./data/inventory.db'),
  API_KEY: z.string().default('dev-api-key'),
  RATE_LIMIT_MAX: z.coerce.number().default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);
```

**src/config/database.ts**
```typescript
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from '../db/schema';
import { env } from './env';
import { mkdirSync } from 'fs';
import { dirname } from 'path';

export function createDatabase() {
  const dbPath = env.DATABASE_URL;
  
  // Ensure directory exists
  const dir = dirname(dbPath);
  mkdirSync(dir, { recursive: true });
  
  const sqlite = new Database(dbPath);
  
  // Enable WAL mode for better performance
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  
  const db = drizzle(sqlite, { schema });
  
  return { db, sqlite };
}

export type Database = ReturnType<typeof createDatabase>['db'];
export type SQLiteConnection = ReturnType<typeof createDatabase>['sqlite'];
```

**src/db/schema.ts**
```typescript
import { sqliteTable, text, integer, real, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// ==========================================
// Warehouse Table
// ==========================================
export const warehouses = sqliteTable('warehouses', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  location: text('location').notNull(),
  status: text('status', { enum: ['active', 'inactive', 'maintenance'] }).notNull().default('active'),
  capacity: integer('capacity').notNull().default(0),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

// ==========================================
// Product Table
// ==========================================
export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').default(''),
  unitOfMeasure: text('unit_of_measure').notNull().default('unit'),
  unitCost: real('unit_cost').notNull().default(0),
  unitPrice: real('unit_price').notNull().default(0),
  category: text('category').default('uncategorized'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => ({
  skuIdx: uniqueIndex('sku_idx').on(table.sku),
}));

// ==========================================
// Stock Level Table
// ==========================================
export const stockLevels = sqliteTable('stock_levels', {
  id: text('id').primaryKey(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id, { 
    onDelete: 'cascade', 
    onUpdate: 'cascade' 
  }),
  productId: text('product_id').notNull().references(() => products.id, { 
    onDelete: 'cascade', 
    onUpdate: 'cascade' 
  }),
  quantity: integer('quantity').notNull().default(0),
  reservedQuantity: integer('reserved_quantity').notNull().default(0),
  reorderPoint: integer('reorder_point').notNull().default(10),
  maximumStock: integer('maximum_stock').notNull().default(1000),
  lastCountedAt: text('last_counted_at'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => ({
  warehouseProductIdx: uniqueIndex('warehouse_product_idx').on(table.warehouseId, table.productId),
}));

// ==========================================
// Audit Log Table
// ==========================================
export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  entityType: text('entity_type', { 
    enum: ['warehouse', 'product', 'stock_level', 'system'] 
  }).notNull(),
  entityId: text('entity_id').notNull(),
  action: text('action', { 
    enum: ['create', 'update', 'delete', 'adjust', 'transfer', 'reserve', 'release', 'count'] 
  }).notNull(),
  performedBy: text('performed_by').notNull().default('system'),
  previousState: text('previous_state', { mode: 'json' }),
  newState: text('new_state', { mode: 'json' }),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  metadata: text('metadata', { mode: 'json' }),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => ({
  entityIdx: uniqueIndex('entity_idx').on(table.entityType, table.entityId),
  createdAtIdx: uniqueIndex('created_at_idx').on(table.createdAt),
}));
```

### 5.3 Entity Classes

**src/entities/warehouse.entity.ts**
```typescript
import { z } from 'zod';

// ==========================================
// Warehouse Entity
// ==========================================
export class Warehouse {
  constructor(
    public readonly id: string,
    public name: string,
    public location: string,
    public status: 'active' | 'inactive' | 'maintenance',
    public capacity: number,
    public readonly createdAt: Date,
    public updatedAt: Date
  ) {}

  static create(data: CreateWarehouseDTO): Warehouse {
    return new Warehouse(
      data.id,
      data.name,
      data.location,
      data.status || 'active',
      data.capacity || 0,
      new Date(),
      new Date()
    );
  }

  update(data: Partial<UpdateWarehouseDTO>): Warehouse {
    if (data.name !== undefined) this.name = data.name;
    if (data.location !== undefined) this.location = data.location;
    if (data.status !== undefined) this.status = data.status;
    if (data.capacity !== undefined) this.capacity = data.capacity;
    this.updatedAt = new Date();
    return this;
  }

  deactivate(): Warehouse {
    this.status = 'inactive';
    this.updatedAt = new Date();
    return this;
  }

  toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      name: this.name,
      location: this.location,
      status: this.status,
      capacity: this.capacity,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}

// ==========================================
// DTOs
// ==========================================
export interface CreateWarehouseDTO {
  id: string;
  name: string;
  location: string;
  status?: 'active' | 'inactive' | 'maintenance';
  capacity?: number;
}

export interface UpdateWarehouseDTO {
  name?: string;
  location?: string;
  status?: 'active' | 'inactive' | 'maintenance';
  capacity?: number;
}

export interface WarehouseFilters {
  status?: 'active' | 'inactive' | 'maintenance';
  search?: string;
  limit?: number;
  offset?: number;
}
```

**src/entities/product.entity.ts**
```typescript
// ==========================================
// Product Entity
// ==========================================
export class Product {
  constructor(
    public readonly id: string,
    public sku: string,
    public name: string,
    public description: string,
    public unitOfMeasure: string,
    public unitCost: number,
    public unitPrice: number,
    public category: string,
    public readonly createdAt: Date,
    public updatedAt: Date
  ) {}

  static create(data: CreateProductDTO): Product {
    return new Product(
      data.id,
      data.sku,
      data.name,
      data.description || '',
      data.unitOfMeasure || 'unit',
      data.unitCost || 0,
      data.unitPrice || 0,
      data.category || 'uncategorized',
      new Date(),
      new Date()
    );
  }

  update(data: Partial<UpdateProductDTO>): Product {
    if (data.sku !== undefined) this.sku = data.sku;
    if (data.name !== undefined) this.name = data.name;
    if (data.description !== undefined) this.description = data.description;
    if (data.unitOfMeasure !== undefined) this.unitOfMeasure = data.unitOfMeasure;
    if (data.unitCost !== undefined) this.unitCost = data.unitCost;
    if (data.unitPrice !== undefined) this.unitPrice = data.unitPrice;
    if (data.category !== undefined) this.category = data.category;
    this.updatedAt = new Date();
    return this;
  }

  calculateMargin(): number {
    if (this.unitCost === 0) return 0;
    return ((this.unitPrice - this.unitCost) / this.unitCost) * 100;
  }

  toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      sku: this.sku,
      name: this.name,
      description: this.description,
      unitOfMeasure: this.unitOfMeasure,
      unitCost: this.unitCost,
      unitPrice: this.unitPrice,
      category: this.category,
      margin: this.calculateMargin(),
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}

// ==========================================
// DTOs
// ==========================================
export interface CreateProductDTO {
  id: string;
  sku: string;
  name: string;
  description?: string;
  unitOfMeasure?: string;
  unitCost?: number;
  unitPrice?: number;
  category?: string;
}

export interface UpdateProductDTO {
  sku?: string;
  name?: string;
  description?: string;
  unitOfMeasure?: string;
  unitCost?: number;
  unitPrice?: number;
  category?: string;
}

export interface ProductFilters {
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
  offset?: number;
}
```

**src/entities/stock-level.entity.ts**
```typescript
// ==========================================
// Stock Level Entity
// ==========================================
export class StockLevel {
  constructor(
    public readonly id: string,
    public readonly warehouseId: string,
    public readonly productId: string,
    public quantity: number,
    public reservedQuantity: number,
    public reorderPoint: number,
    public maximumStock: number,
    public lastCountedAt: Date | null,
    public readonly createdAt: Date,
    public updatedAt: Date
  ) {}

  static create(data: CreateStockDTO): StockLevel {
    return new StockLevel(
      data.id,
      data.warehouseId,
      data.productId,
      data.quantity || 0,
      data.reservedQuantity || 0,
      data.reorderPoint || 10,
      data.maximumStock || 1000,
      null,
      new Date(),
      new Date()
    );
  }

  get availableQuantity(): number {
    return this.quantity - this.reservedQuantity;
  }

  adjustQuantity(delta: number, reason: string): StockLevel {
    const newQuantity = this.quantity + delta;
    if (newQuantity < 0) {
      throw new Error(`Insufficient stock: cannot adjust by ${delta}. Current quantity: ${this.quantity}`);
    }
    if (newQuantity > this.maximumStock) {
      throw new Error(`Stock adjustment exceeds maximum stock level of ${this.maximumStock}`);
    }
    this.quantity = newQuantity;
    this.updatedAt = new Date();
    return this;
  }

  reserveQuantity(quantity: number): StockLevel {
    if (quantity > this.availableQuantity) {
      throw new Error(`Cannot reserve ${quantity} units. Only ${this.availableQuantity} available.`);
    }
    this.reservedQuantity += quantity;
    this.updatedAt = new Date();
    return this;
  }

  releaseReservation(quantity: number): StockLevel {
    if (quantity > this.reservedQuantity) {
      throw new Error(`Cannot release ${quantity} reserved units. Only ${this.reservedQuantity} reserved.`);
    }
    this.reservedQuantity -= quantity;
    this.updatedAt = new Date();
    return this;
  }

  isLowStock(): boolean {
    return this.availableQuantity <= this.reorderPoint;
  }

  isOverstocked(): boolean {
    return this.quantity > this.maximumStock * 0.9;
  }

  toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      warehouseId: this.warehouseId,
      productId: this.productId,
      quantity: this.quantity,
      reservedQuantity: this.reservedQuantity,
      availableQuantity: this.availableQuantity,
      reorderPoint: this.reorderPoint,
      maximumStock: this.maximumStock,
      isLowStock: this.isLowStock(),
      isOverstocked: this.isOverstocked(),
      lastCountedAt: this.lastCountedAt?.toISOString() || null,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}

// ==========================================
// DTOs
// ==========================================
export interface CreateStockDTO {
  id: string;
  warehouseId: string;
  productId: string;
  quantity?: number;
  reservedQuantity?: number;
  reorderPoint?: number;
  maximumStock?: number;
}

export interface UpdateStockDTO {
  quantity?: number;
  reservedQuantity?: number;
  reorderPoint?: number;
  maximumStock?: number;
}

export interface StockFilters {
  warehouseId?: string;
  productId?: string;
  lowStock?: boolean;
  limit?: number;
  offset?: number;
}

export interface TransferResult {
  fromStock: StockLevel;
  toStock: StockLevel;
  quantity: number;
}
```

**src/entities/audit-log.entity.ts**
```typescript
// ==========================================
// Audit Log Entity
// ==========================================
export class AuditLog {
  constructor(
    public readonly id: string,
    public readonly entityType: 'warehouse' | 'product' | 'stock_level' | 'system',
    public readonly entityId: string,
    public readonly action: 'create' | 'update' | 'delete' | 'adjust' | 'transfer' | 'reserve' | 'release' | 'count',
    public readonly performedBy: string,
    public readonly previousState: Record<string, unknown> | null,
    public readonly newState: Record<string, unknown> | null,
    public readonly ipAddress: string | null,
    public readonly userAgent: string | null,
    public readonly metadata: Record<string, unknown> | null,
    public readonly createdAt: Date
  ) {}

  static create(data: CreateAuditLogDTO): AuditLog {
    return new AuditLog(
      data.id,
      data.entityType,
      data.entityId,
      data.action,
      data.performedBy || 'system',
      data.previousState || null,
      data.newState || null,
      data.ipAddress || null,
      data.userAgent || null,
      data.metadata || null,
      new Date()
    );
  }

  getChanges(): DiffResult {
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    
    if (this.previousState && this.newState) {
      const allKeys = new Set([
        ...Object.keys(this.previousState),
        ...Object.keys(this.newState),
      ]);
      
      for (const key of allKeys) {
        const oldValue = this.previousState[key];
        const newValue = this.newState[key];
        
        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          changes[key] = { from: oldValue, to: newValue };
        }
      }
    }
    
    return {
      hasChanges: Object.keys(changes).length > 0,
      changes,
      changeCount: Object.keys(changes).length,
    };
  }

  toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      entityType: this.entityType,
      entityId: this.entityId,
      action: this.action,
      performedBy: this.performedBy,
      changes: this.getChanges(),
      ipAddress: this.ipAddress,
      userAgent: this.userAgent,
      metadata: this.metadata,
      createdAt: this.createdAt.toISOString(),
    };
  }
}

// ==========================================
// DTOs
// ==========================================
export interface CreateAuditLogDTO {
  id: string;
  entityType: 'warehouse' | 'product' | 'stock_level' | 'system';
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'adjust' | 'transfer' | 'reserve' | 'release' | 'count';
  performedBy?: string;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface AuditFilters {
  entityType?: string;
  entityId?: string;
  action?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface DiffResult {
  hasChanges: boolean;
  changes: Record<string, { from: unknown; to: unknown }>;
  changeCount: number;
}
```

### 5.4 Service Layer

**src/services/warehouse.service.ts**
```typescript
import { Warehouse, CreateWarehouseDTO, UpdateWarehouseDTO, WarehouseFilters } from '../entities/warehouse.entity';
import { WarehouseRepository } from '../repositories/warehouse.repository';
import { AuditService } from './audit.service';
import { generateId } from '../utils/id-generator';

export class WarehouseService {
  constructor(
    private readonly warehouseRepository: WarehouseRepository,
    private readonly auditService: AuditService
  ) {}

  async create(data: Omit<CreateWarehouseDTO, 'id'>): Promise<Warehouse> {
    const warehouse = Warehouse.create({
      ...data,
      id: generateId('wh'),
    });
    
    const created = await this.warehouseRepository.create(warehouse);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'warehouse',
      entityId: created.id,
      action: 'create',
      performedBy: 'system',
      newState: created.toJSON() as Record<string, unknown>,
    });
    
    return created;
  }

  async getById(id: string): Promise<Warehouse | null> {
    return this.warehouseRepository.findById(id);
  }

  async list(filters?: WarehouseFilters): Promise<Warehouse[]> {
    return this.warehouseRepository.findAll(filters);
  }

  async update(id: string, data: UpdateWarehouseDTO): Promise<Warehouse | null> {
    const existing = await this.warehouseRepository.findById(id);
    if (!existing) return null;
    
    const previousState = existing.toJSON() as Record<string, unknown>;
    existing.update(data);
    
    const updated = await this.warehouseRepository.update(id, existing);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'warehouse',
      entityId: id,
      action: 'update',
      performedBy: 'system',
      previousState,
      newState: updated.toJSON() as Record<string, unknown>,
    });
    
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.warehouseRepository.findById(id);
    if (!existing) return false;
    
    await this.warehouseRepository.delete(id);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'warehouse',
      entityId: id,
      action: 'delete',
      performedBy: 'system',
      previousState: existing.toJSON() as Record<string, unknown>,
    });
    
    return true;
  }
}
```

**src/services/product.service.ts**
```typescript
import { Product, CreateProductDTO, UpdateProductDTO, ProductFilters } from '../entities/product.entity';
import { ProductRepository } from '../repositories/product.repository';
import { AuditService } from './audit.service';
import { generateId } from '../utils/id-generator';

export class ProductService {
  constructor(
    private readonly productRepository: ProductRepository,
    private readonly auditService: AuditService
  ) {}

  async create(data: Omit<CreateProductDTO, 'id'>): Promise<Product> {
    const existingSku = await this.productRepository.findBySku(data.sku);
    if (existingSku) {
      throw new Error(`Product with SKU '${data.sku}' already exists`);
    }
    
    const product = Product.create({
      ...data,
      id: generateId('prod'),
    });
    
    const created = await this.productRepository.create(product);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'product',
      entityId: created.id,
      action: 'create',
      performedBy: 'system',
      newState: created.toJSON() as Record<string, unknown>,
    });
    
    return created;
  }

  async getById(id: string): Promise<Product | null> {
    return this.productRepository.findById(id);
  }

  async list(filters?: ProductFilters): Promise<Product[]> {
    return this.productRepository.findAll(filters);
  }

  async update(id: string, data: UpdateProductDTO): Promise<Product | null> {
    const existing = await this.productRepository.findById(id);
    if (!existing) return null;
    
    if (data.sku && data.sku !== existing.sku) {
      const skuExists = await this.productRepository.findBySku(data.sku);
      if (skuExists) {
        throw new Error(`SKU '${data.sku}' is already in use`);
      }
    }
    
    const previousState = existing.toJSON() as Record<string, unknown>;
    existing.update(data);
    
    const updated = await this.productRepository.update(id, existing);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'product',
      entityId: id,
      action: 'update',
      performedBy: 'system',
      previousState,
      newState: updated.toJSON() as Record<string, unknown>,
    });
    
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.productRepository.findById(id);
    if (!existing) return false;
    
    await this.productRepository.delete(id);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'product',
      entityId: id,
      action: 'delete',
      performedBy: 'system',
      previousState: existing.toJSON() as Record<string, unknown>,
    });
    
    return true;
  }
}
```

**src/services/stock.service.ts**
```typescript
import { StockLevel, CreateStockDTO, UpdateStockDTO, StockFilters, TransferResult } from '../entities/stock-level.entity';
import { StockRepository } from '../repositories/stock.repository';
import { WarehouseRepository } from '../repositories/warehouse.repository';
import { ProductRepository } from '../repositories/product.repository';
import { AuditService } from './audit.service';
import { generateId } from '../utils/id-generator';

export class StockService {
  constructor(
    private readonly stockRepository: StockRepository,
    private readonly warehouseRepository: WarehouseRepository,
    private readonly productRepository: ProductRepository,
    private readonly auditService: AuditService
  ) {}

  async create(data: Omit<CreateStockDTO, 'id'>): Promise<StockLevel> {
    // Validate warehouse and product exist
    const warehouse = await this.warehouseRepository.findById(data.warehouseId);
    if (!warehouse) {
      throw new Error(`Warehouse '${data.warehouseId}' not found`);
    }
    
    const product = await this.productRepository.findById(data.productId);
    if (!product) {
      throw new Error(`Product '${data.productId}' not found`);
    }
    
    // Check for existing stock record
    const existing = await this.stockRepository.findByWarehouseAndProduct(
      data.warehouseId,
      data.productId
    );
    if (existing) {
      throw new Error('Stock record already exists for this warehouse and product');
    }
    
    const stock = StockLevel.create({
      ...data,
      id: generateId('stk'),
    });
    
    const created = await this.stockRepository.create(stock);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'stock_level',
      entityId: created.id,
      action: 'create',
      performedBy: 'system',
      newState: created.toJSON() as Record<string, unknown>,
    });
    
    return created;
  }

  async getByWarehouseAndProduct(warehouseId: string, productId: string): Promise<StockLevel | null> {
    return this.stockRepository.findByWarehouseAndProduct(warehouseId, productId);
  }

  async list(filters?: StockFilters): Promise<StockLevel[]> {
    return this.stockRepository.findAll(filters);
  }

  async adjustStock(id: string, delta: number, reason: string): Promise<StockLevel | null> {
    const stock = await this.stockRepository.findById(id);
    if (!stock) return null;
    
    const previousState = stock.toJSON() as Record<string, unknown>;
    stock.adjustQuantity(delta, reason);
    
    const updated = await this.stockRepository.update(id, stock);
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'stock_level',
      entityId: id,
      action: 'adjust',
      performedBy: 'system',
      previousState,
      newState: updated.toJSON() as Record<string, unknown>,
      metadata: { delta, reason },
    });
    
    return updated;
  }

  async transferStock(
    fromWarehouseId: string,
    toWarehouseId: string,
    productId: string,
    quantity: number
  ): Promise<TransferResult> {
    if (quantity <= 0) {
      throw new Error('Transfer quantity must be positive');
    }
    
    const fromStock = await this.stockRepository.findByWarehouseAndProduct(fromWarehouseId, productId);
    if (!fromStock) {
      throw new Error(`No stock found in source warehouse '${fromWarehouseId}' for product '${productId}'`);
    }
    
    let toStock = await this.stockRepository.findByWarehouseAndProduct(toWarehouseId, productId);
    if (!toStock) {
      // Create stock record in destination warehouse
      toStock = StockLevel.create({
        id: generateId('stk'),
        warehouseId: toWarehouseId,
        productId,
        quantity: 0,
      });
      toStock = await this.stockRepository.create(toStock);
    }
    
    // Perform transfer
    const fromPreviousState = fromStock.toJSON() as Record<string, unknown>;
    const toPreviousState = toStock.toJSON() as Record<string, unknown>;
    
    fromStock.adjustQuantity(-quantity, `Transfer to warehouse ${toWarehouseId}`);
    toStock.adjustQuantity(quantity, `Transfer from warehouse ${fromWarehouseId}`);
    
    const updatedFrom = await this.stockRepository.update(fromStock.id, fromStock);
    const updatedTo = await this.stockRepository.update(toStock.id, toStock);
    
    // Log audit events
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'stock_level',
      entityId: fromStock.id,
      action: 'transfer',
      performedBy: 'system',
      previousState: fromPreviousState,
      newState: updatedFrom.toJSON() as Record<string, unknown>,
      metadata: { toWarehouseId, quantity, direction: 'outbound' },
    });
    
    await this.auditService.logAction({
      id: generateId('audit'),
      entityType: 'stock_level',
      entityId: toStock.id,
      action: 'transfer',
      performedBy: 'system',
      previousState: toPreviousState,
      newState: updatedTo.toJSON() as Record<string, unknown>,
      metadata: { fromWarehouseId, quantity, direction: 'inbound' },
    });
    
    return { fromStock: updatedFrom, toStock: updatedTo, quantity };
  }

  async getLowStockAlerts(): Promise<StockLevel[]> {
    return this.stockRepository.getLowStockItems();
  }
}
```

**src/services/audit.service.ts**
```typescript
import { AuditLog, CreateAuditLogDTO, AuditFilters } from '../entities/audit-log.entity';
import { AuditRepository } from '../repositories/audit.repository';

export class AuditService {
  constructor(private readonly auditRepository: AuditRepository) {}

  async logAction(data: CreateAuditLogDTO): Promise<AuditLog> {
    const auditLog = AuditLog.create(data);
    return this.auditRepository.create(auditLog);
  }

  async getByEntity(entityType: string, entityId: string): Promise<AuditLog[]> {
    return this.auditRepository.findByEntity(entityType, entityId);
  }

  async getByDateRange(startDate: Date, endDate: Date): Promise<AuditLog[]> {
    return this.auditRepository.findByDateRange(startDate, endDate);
  }

  async getRecentActions(limit: number = 100): Promise<AuditLog[]> {
    return this.auditRepository.findRecent(limit);
  }

  async list(filters?: AuditFilters): Promise<AuditLog[]> {
    return this.auditRepository.findAll(filters);
  }
}
```

### 5.5 Repository Layer

**src/repositories/warehouse.repository.ts**
```typescript
import { eq, like, and, SQL } from 'drizzle-orm';
import { Database } from '../config/database';
import { warehouses } from '../db/schema';
import { Warehouse, WarehouseFilters } from '../entities/warehouse.entity';

export class WarehouseRepository {
  constructor(private readonly db: Database) {}

  async create(warehouse: Warehouse): Promise<Warehouse> {
    const [result] = await this.db
      .insert(warehouses)
      .values({
        id: warehouse.id,
        name: warehouse.name,
        location: warehouse.location,
        status: warehouse.status,
        capacity: warehouse.capacity,
        createdAt: warehouse.createdAt.toISOString(),
        updatedAt: warehouse.updatedAt.toISOString(),
      })
      .returning();
    
    return this.mapToEntity(result);
  }

  async findById(id: string): Promise<Warehouse | null> {
    const [result] = await this.db
      .select()
      .from(warehouses)
      .where(eq(warehouses.id, id))
      .limit(1);
    
    return result ? this.mapToEntity(result) : null;
  }

  async findAll(filters?: WarehouseFilters): Promise<Warehouse[]> {
    const conditions: SQL[] = [];
    
    if (filters?.status) {
      conditions.push(eq(warehouses.status, filters.status));
    }
    
    if (filters?.search) {
      conditions.push(
        like(warehouses.name, `%${filters.search}%`)
      );
    }
    
    const query = this.db
      .select()
      .from(warehouses)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(filters?.limit || 100)
      .offset(filters?.offset || 0);
    
    const results = await query;
    return results.map(r => this.mapToEntity(r));
  }

  async update(id: string, warehouse: Warehouse): Promise<Warehouse> {
    const [result] = await this.db
      .update(warehouses)
      .set({
        name: warehouse.name,
        location: warehouse.location,
        status: warehouse.status,
        capacity: warehouse.capacity,
        updatedAt: warehouse.updatedAt.toISOString(),
      })
      .where(eq(warehouses.id, id))
      .returning();
    
    return this.mapToEntity(result);
  }

  async delete(id: string): Promise<void> {
    await this.db
      .delete(warehouses)
      .where(eq(warehouses.id, id));
  }

  private mapToEntity(data: typeof warehouses.$inferSelect): Warehouse {
    return new Warehouse(
      data.id,
      data.name,
      data.location,
      data.status as 'active' | 'inactive' | 'maintenance',
      data.capacity,
      new Date(data.createdAt),
      new Date(data.updatedAt)
    );
  }
}
```

**src/repositories/product.repository.ts**
```typescript
import { eq, like, and, gte, lte, SQL } from 'drizzle-orm';
import { Database } from '../config/database';
import { products } from '../db/schema';
import { Product, ProductFilters } from '../entities/product.entity';

export class ProductRepository {
  constructor(private readonly db: Database) {}

  async create(product: Product): Promise<Product> {
    const [result] = await this.db
      .insert(products)
      .values({
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        unitOfMeasure: product.unitOfMeasure,
        unitCost: product.unitCost,
        unitPrice: product.unitPrice,
        category: product.category,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      })
      .returning();
    
    return this.mapToEntity(result);
  }

  async findById(id: string): Promise<Product | null> {
    const [result] = await this.db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    
    return result ? this.mapToEntity(result) : null;
  }

  async findBySku(sku: string): Promise<Product | null> {
    const [result] = await this.db
      .select()
      .from(products)
      .where(eq(products.sku, sku))
      .limit(1);
    
    return result ? this.mapToEntity(result) : null;
  }

  async findAll(filters?: ProductFilters): Promise<Product[]> {
    const conditions: SQL[] = [];
    
    if (filters?.category) {
      conditions.push(eq(products.category, filters.category));
    }
    
    if (filters?.search) {
      conditions.push(
        like(products.name, `%${filters.search}%`)
      );
    }
    
    if (filters?.minPrice !== undefined) {
      conditions.push(gte(products.unitPrice, filters.minPrice));
    }
    
    if (filters?.maxPrice !== undefined) {
      conditions.push(lte(products.unitPrice, filters.maxPrice));
    }
    
    const query = this.db
      .select()
      .from(products)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(filters?.limit || 100)
      .offset(filters?.offset || 0);
    
    const results = await query;
    return results.map(r => this.mapToEntity(r));
  }

  async update(id: string, product: Product): Promise<Product> {
    const [result] = await this.db
      .update(products)
      .set({
        sku: product.sku,
        name: product.name,
        description: product.description,
        unitOfMeasure: product.unitOfMeasure,
        unitCost: product.unitCost,
        unitPrice: product.unitPrice,
        category: product.category,
        updatedAt: product.updatedAt.toISOString(),
      })
      .where(eq(products.id, id))
      .returning();
    
    return this.mapToEntity(result);
  }

  async delete(id: string): Promise<void> {
    await this.db
      .delete(products)
      .where(eq(products.id, id));
  }

  private mapToEntity(data: typeof products.$inferSelect): Product {
    return new Product(
      data.id,
      data.sku,
      data.name,
      data.description || '',
      data.unitOfMeasure || 'unit',
      data.unitCost,
      data.unitPrice,
      data.category || 'uncategorized',
      new Date(data.createdAt),
      new Date(data.updatedAt)
    );
  }
}
```

**src/repositories/stock.repository.ts**
```typescript
import { eq, and, lte, SQL } from 'drizzle-orm';
import { Database } from '../config/database';
import { stockLevels } from '../db/schema';
import { StockLevel, StockFilters } from '../entities/stock-level.entity';

export class StockRepository {
  constructor(private readonly db: Database) {}

  async create(stock: StockLevel): Promise<StockLevel> {
    const [result] = await this.db
      .insert(stockLevels)
      .values({
        id: stock.id,
        warehouseId: stock.warehouseId,
        productId: stock.productId,
        quantity: stock.quantity,
        reservedQuantity: stock.reservedQuantity,
        reorderPoint: stock.reorderPoint,
        maximumStock: stock.maximumStock,
        createdAt: stock.createdAt.toISOString(),
        updatedAt: stock.updatedAt.toISOString(),
      })
      .returning();
    
    return this.mapToEntity(result);
  }

  async findById(id: string): Promise<StockLevel | null> {
    const [result] = await this.db
      .select()
      .from(stockLevels)
      .where(eq(stockLevels.id, id))
      .limit(1);
    
    return result ? this.mapToEntity(result) : null;
  }

  async findByWarehouseAndProduct(warehouseId: string, productId: string): Promise<StockLevel | null> {
    const [result] = await this.db
      .select()
      .from(stockLevels)
      .where(
        and(
          eq(stockLevels.warehouseId, warehouseId),
          eq(stockLevels.productId, productId)
        )
      )
      .limit(1);
    
    return result ? this.mapToEntity(result) : null;
  }

  async findAll(filters?: StockFilters): Promise<StockLevel[]> {
    const conditions: SQL[] = [];
    
    if (filters?.warehouseId) {
      conditions.push(eq(stockLevels.warehouseId, filters.warehouseId));
    }
    
    if (filters?.productId) {
      conditions.push(eq(stockLevels.productId, filters.productId));
    }
    
    const query = this.db
      .select()
      .from(stockLevels)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(filters?.limit || 100)
      .offset(filters?.offset || 0);
    
    const results = await query;
    return results.map(r => this.mapToEntity(r));
  }

  async update(id: string, stock: StockLevel): Promise<StockLevel> {
    const [result] = await this.db
      .update(stockLevels)
      .set({
        quantity: stock.quantity,
        reservedQuantity: stock.reservedQuantity,
        reorderPoint: stock.reorderPoint,
        maximumStock: stock.maximumStock,
        updatedAt: stock.updatedAt.toISOString(),
      })
      .where(eq(stockLevels.id, id))
      .returning();
    
    return this.mapToEntity(result);
  }

  async delete(id: string): Promise<void> {
    await this.db
      .delete(stockLevels)
      .where(eq(stockLevels.id, id));
  }

  async getLowStockItems(): Promise<StockLevel[]> {
    const results = await this.db
      .select()
      .from(stockLevels)
      .where(
        lte(
          stockLevels.quantity,
          stockLevels.reorderPoint
        )
      )
      .limit(100);
    
    return results.map(r => this.mapToEntity(r));
  }

  private mapToEntity(data: typeof stockLevels.$inferSelect): StockLevel {
    return new StockLevel(
      data.id,
      data.warehouseId,
      data.productId,
      data.quantity,
      data.reservedQuantity,
      data.reorderPoint,
      data.maximumStock,
      data.lastCountedAt ? new Date(data.lastCountedAt) : null,
      new Date(data.createdAt),
      new Date(data.updatedAt)
    );
  }
}
```

**src/repositories/audit.repository.ts**
```typescript
import { eq, and, gte, lte, desc, SQL } from 'drizzle-orm';
import { Database } from '../config/database';
import { auditLogs } from '../db/schema';
import { AuditLog, AuditFilters } from '../entities/audit-log.entity';

export class AuditRepository {
  constructor(private readonly db: Database) {}

  async create(auditLog: AuditLog): Promise<AuditLog> {
    const [result] = await this.db
      .insert(auditLogs)
      .values({
        id: auditLog.id,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        action: auditLog.action,
        performedBy: auditLog.performedBy,
        previousState: auditLog.previousState as Record<string, unknown> | null,
        newState: auditLog.newState as Record<string, unknown> | null,
        ipAddress: auditLog.ipAddress,
        userAgent: auditLog.userAgent,
        metadata: auditLog.metadata as Record<string, unknown> | null,
        createdAt: auditLog.createdAt.toISOString(),
      })
      .returning();
    
    return this.mapToEntity(result);
  }

  async findById(id: string): Promise<AuditLog | null> {
    const [result] = await this.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.id, id))
      .limit(1);
    
    return result ? this.mapToEntity(result) : null;
  }

  async findByEntity(entityType: string, entityId: string): Promise<AuditLog[]> {
    const results = await this.db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.entityType, entityType),
          eq(auditLogs.entityId, entityId)
        )
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
    
    return results.map(r => this.mapToEntity(r));
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<AuditLog[]> {
    const results = await this.db
      .select()
      .from(auditLogs)
      .where(
        and(
          gte(auditLogs.createdAt, startDate.toISOString()),
          lte(auditLogs.createdAt, endDate.toISOString())
        )
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1000);
    
    return results.map(r => this.mapToEntity(r));
  }

  async findRecent(limit: number = 100): Promise<AuditLog[]> {
    const results = await this.db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
    
    return results.map(r => this.mapToEntity(r));
  }

  async findAll(filters?: AuditFilters): Promise<AuditLog[]> {
    const conditions: SQL[] = [];
    
    if (filters?.entityType) {
      conditions.push(eq(auditLogs.entityType, filters.entityType));
    }
    
    if (filters?.entityId) {
      conditions.push(eq(auditLogs.entityId, filters.entityId));
    }
    
    if (filters?.action) {
      conditions.push(eq(auditLogs.action, filters.action));
    }
    
    if (filters?.startDate) {
      conditions.push(gte(auditLogs.createdAt, filters.startDate.toISOString()));
    }
    
    if (filters?.endDate) {
      conditions.push(lte(auditLogs.createdAt, filters.endDate.toISOString()));
    }
    
    const query = this.db
      .select()
      .from(auditLogs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(auditLogs.createdAt))
      .limit(filters?.limit || 100)
      .offset(filters?.offset || 0);
    
    const results = await query;
    return results.map(r => this.mapToEntity(r));
  }

  private mapToEntity(data: typeof auditLogs.$inferSelect): AuditLog {
    return new AuditLog(
      data.id,
      data.entityType as 'warehouse' | 'product' | 'stock_level' | 'system',
      data.entityId,
      data.action as 'create' | 'update' | 'delete' | 'adjust' | 'transfer' | 'reserve' | 'release' | 'count',
      data.performedBy,
      data.previousState as Record<string, unknown> | null,
      data.newState as Record<string, unknown> | null,
      data.ipAddress,
      data.userAgent,
      data.metadata as Record<string, unknown> | null,
      new Date(data.createdAt)
    );
  }
}
```

### 5.6 Middleware Layer

**src/middleware/rate-limiter.ts**
```typescript
import { Context, Next } from 'hono';
import { env } from '../config/env';

// ==========================================
// In-Memory Rate Limiter
// ==========================================
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

export class RateLimiter {
  private store: Map<string, RateLimitEntry> = new Map();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests?: number, windowMs?: number) {
    this.maxRequests = maxRequests || env.RATE_LIMIT_MAX;
    this.windowMs = windowMs || env.RATE_LIMIT_WINDOW_MS;
  }

  async middleware(c: Context, next: Next): Promise<void> {
    const key = this.generateKey(c);
    const now = Date.now();
    
    let entry = this.store.get(key);
    
    if (!entry || now > entry.resetTime) {
      entry = {
        count: 0,
        resetTime: now + this.windowMs,
      };
      this.store.set(key, entry);
    }
    
    entry.count++;
    
    // Set rate limit headers
    c.header('X-RateLimit-Limit', this.maxRequests.toString());
    c.header('X-RateLimit-Remaining', Math.max(0, this.maxRequests - entry.count).toString());
    c.header('X-RateLimit-Reset', Math.ceil(entry.resetTime / 1000).toString());
    
    if (entry.count > this.maxRequests) {
      c.status(429 as import('hono/utils/http-status').StatusCode);
      c.json({
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Max ${this.maxRequests} requests per ${this.windowMs / 1000}s`,
        retryAfter: Math.ceil((entry.resetTime - now) / 1000),
      });
      return;
    }
    
    await next();
  }

  private generateKey(c: Context): string {
    const ip = c.req.header('x-forwarded-for') || 
               c.req.header('x-real-ip') || 
               'unknown';
    const route = c.req.path;
    return `${ip}:${route}`;
  }

  resetLimit(key: string): void {
    this.store.delete(key);
  }

  clearExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetTime) {
        this.store.delete(key);
      }
    }
  }
}

// Singleton instance
export const rateLimiter = new RateLimiter();
```

**src/middleware/auth.ts**
```typescript
import { Context, Next } from 'hono';
import { env } from '../config/env';

export async function authMiddleware(c: Context, next: Next): Promise<void> {
  const apiKey = c.req.header('x-api-key');
  
  if (!apiKey) {
    c.status(401 as import('hono/utils/http-status').StatusCode);
    c.json({
      error: 'Unauthorized',
      message: 'Missing API key. Provide it via x-api-key header.',
    });
    return;
  }
  
  if (apiKey !== env.API_KEY) {
    c.status(403 as import('hono/utils/http-status').StatusCode);
    c.json({
      error: 'Forbidden',
      message: 'Invalid API key.',
    });
    return;
  }
  
  await next();
}
```

**src/middleware/error-handler.ts**
```typescript
import { Context } from 'hono';
import { StatusCode } from 'hono/utils/http-status';

// ==========================================
// Custom Error Classes
// ==========================================
export class AppError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code: string = 'INTERNAL_ERROR',
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(entity: string, id: string) {
    super(
      `${entity} with ID '${id}' not found`,
      404,
      'NOT_FOUND'
    );
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 400, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
    this.name = 'ConflictError';
  }
}

// ==========================================
// Error Handler Middleware
// ==========================================
export function errorHandler(err: Error, c: Context): Response {
  console.error(`[ERROR] ${err.name}: ${err.message}`, err.stack);
  
  if (err instanceof AppError) {
    const statusCode = err.statusCode as StatusCode;
    c.status(statusCode);
    return c.json({
      error: err.code,
      message: err.message,
      details: err.details || undefined,
      timestamp: new Date().toISOString(),
    });
  }
  
  // Handle unknown errors
  c.status(500 as StatusCode);
  return c.json({
    error: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
    timestamp: new Date().toISOString(),
  });
}
```

**src/middleware/logging.ts**
```typescript
import { Context, Next } from 'hono';

export async function loggingMiddleware(c: Context, next: Next): Promise<void> {
  const start = Date.now();
  const method = c.req.method;
  const path = c.req.path;
  
  console.log(`[REQUEST] ${method} ${path} - Started`);
  
  await next();
  
  const duration = Date.now() - start;
  const status = c.res.status;
  
  console.log(`[RESPONSE] ${method} ${path} - ${status} (${duration}ms)`);
}
```

### 5.7 Validators (Zod Schemas)

**src/validators/warehouse.schema.ts**
```typescript
import { z } from 'zod';

export const createWarehouseSchema = z.object({
  name: z.string().min(1, 'Warehouse name is required').max(100),
  location: z.string().min(1, 'Location is required').max(200),
  status: z.enum(['active', 'inactive', 'maintenance']).optional().default('active'),
  capacity: z.number().int().positive().optional().default(0),
});

export const updateWarehouseSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  location: z.string().min(1).max(200).optional(),
  status: z.enum(['active', 'inactive', 'maintenance']).optional(),
  capacity: z.number().int().positive