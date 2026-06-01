# Persistence Strategy: Inventory Ledger

## 1. Entity-Relationship Diagram / Table Layouts

### Tables (3NF Normalized)

#### `warehouses`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PRIMARY KEY (UUID v4)                |
| name         | VARCHAR(255) | NOT NULL, UNIQUE                     |
| location     | VARCHAR(500) | NOT NULL                             |
| capacity     | INTEGER      | NOT NULL, CHECK(capacity > 0)        |
| created_at   | TEXT         | NOT NULL DEFAULT (datetime('now'))   |
| updated_at   | TEXT         | NOT NULL DEFAULT (datetime('now'))   |

#### `products`
| Column         | Type         | Constraints                          |
|----------------|--------------|--------------------------------------|
| id             | VARCHAR(36)  | PRIMARY KEY (UUID v4)                |
| sku            | VARCHAR(100) | NOT NULL, UNIQUE                     |
| name           | VARCHAR(255) | NOT NULL                             |
| description    | TEXT         | NULLABLE                             |
| unit_of_measure| VARCHAR(50)  | NOT NULL DEFAULT 'unit'              |
| unit_price     | REAL         | NOT NULL, CHECK(unit_price >= 0)     |
| reorder_point  | INTEGER      | NOT NULL DEFAULT 0                   |
| created_at     | TEXT         | NOT NULL DEFAULT (datetime('now'))   |
| updated_at     | TEXT         | NOT NULL DEFAULT (datetime('now'))   |

#### `stock_levels`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PRIMARY KEY (UUID v4)                |
| warehouse_id | VARCHAR(36)  | NOT NULL, FK -> warehouses(id) onDelete cascade onUpdate cascade |
| product_id   | VARCHAR(36)  | NOT NULL, FK -> products(id) onDelete cascade onUpdate cascade |
| quantity     | INTEGER      | NOT NULL, CHECK(quantity >= 0)       |
| reserved_qty | INTEGER      | NOT NULL DEFAULT 0, CHECK(reserved_qty >= 0) |
| created_at   | TEXT         | NOT NULL DEFAULT (datetime('now'))   |
| updated_at   | TEXT         | NOT NULL DEFAULT (datetime('now'))   |
| UNIQUE(warehouse_id, product_id) |            |                                      |

#### `audit_logs`
| Column       | Type         | Constraints                          |
|--------------|--------------|--------------------------------------|
| id           | VARCHAR(36)  | PRIMARY KEY (UUID v4)                |
| entity_type  | VARCHAR(50)  | NOT NULL ('warehouse','product','stock_level') |
| entity_id    | VARCHAR(36)  | NOT NULL                             |
| action       | VARCHAR(50)  | NOT NULL ('create','update','delete','adjust') |
| old_value    | TEXT         | NULLABLE (JSON snapshot)             |
| new_value    | TEXT         | NULLABLE (JSON snapshot)             |
| performed_by | VARCHAR(100) | NULLABLE                             |
| created_at   | TEXT         | NOT NULL DEFAULT (datetime('now'))   |

## 2. Advanced Indexing Strategy

| Index Name                     | Table         | Columns              | Type      | Rationale                                      |
|--------------------------------|---------------|----------------------|-----------|------------------------------------------------|
| idx_warehouses_name            | warehouses    | name                 | UNIQUE    | Enforce name uniqueness, fast lookup by name   |
| idx_products_sku               | products      | sku                  | UNIQUE    | Enforce SKU uniqueness, fast product lookup    |
| idx_products_name              | products      | name                 | BTREE     | Search products by name                        |
| idx_stock_levels_warehouse     | stock_levels  | warehouse_id         | BTREE     | Fast join on warehouse queries                 |
| idx_stock_levels_product       | stock_levels  | product_id           | BTREE     | Fast join on product queries                   |
| idx_stock_levels_compound      | stock_levels  | (warehouse_id, product_id) | UNIQUE | Enforce one record per warehouse-product pair  |
| idx_audit_logs_entity          | audit_logs    | (entity_type, entity_id) | BTREE  | Fast lookup of audit trail for any entity      |
| idx_audit_logs_created         | audit_logs    | created_at           | BTREE     | Time-range queries for audit reports           |

## 3. Data Lifecycle Management

### Retention Policy
- **Audit Logs**: Retain for 365 days. After that, archive to cold storage (compressed JSON files) and delete from primary database.
- **Stock Levels**: Retain indefinitely while warehouse/product records exist. Soft-delete not required; cascade delete on parent removal.
- **Warehouses/Products**: Retain indefinitely. Hard deletes cascade to stock_levels and audit_logs.

### Backup Strategy
- **Daily**: Full SQLite dump (`sqlite3 inventory.db .dump > backup_$(date +%Y%m%d).sql`).
- **Weekly**: Compressed backup to S3-compatible object storage.
- **Point-in-Time Recovery**: Not natively supported by SQLite. Use WAL mode for crash resilience.

### Archiving
- Monthly cron job: Move audit_logs older than 365 days to `archive/audit_logs_YYYY_MM.json`.
- Archive format: Newline-delimited JSON, gzip compressed.

## 4. Concurrency & Isolation

### Transaction Isolation Level
- **Default**: `READ COMMITTED` (SQLite default with WAL mode).
- **WAL Mode**: Enabled on connection to allow concurrent reads while writing.

### Optimistic Concurrency Logic
- All `stock_levels` updates use `WHERE quantity = :old_quantity` to prevent lost updates.
- On update conflict, retry up to 3 times with exponential backoff (50ms, 100ms, 200ms).

### Transactional Boundaries
- **Stock Adjustment**: BEGIN TRANSACTION -> SELECT stock_level -> validate quantity >= 0 -> UPDATE stock_level -> INSERT audit_log -> COMMIT.
- **Product Creation**: BEGIN TRANSACTION -> INSERT product -> INSERT initial stock_level (quantity=0) for each warehouse -> INSERT audit_log -> COMMIT.
- **Warehouse Deletion**: BEGIN TRANSACTION -> DELETE stock_levels WHERE warehouse_id = :id -> DELETE warehouses WHERE id = :id -> INSERT audit_log -> COMMIT.
</file>

<file path="docs/schema_reference.sql">
-- SQLite DDL for Inventory Ledger
-- Tables match the 3NF schema described in persistence_strategy.md

CREATE TABLE IF NOT EXISTS warehouses (
    id VARCHAR(36) PRIMARY KEY NOT NULL,
    name VARCHAR(255) NOT NULL UNIQUE,
    location VARCHAR(500) NOT NULL,
    capacity INTEGER NOT NULL CHECK(capacity > 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(36) PRIMARY KEY NOT NULL,
    sku VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    unit_of_measure VARCHAR(50) NOT NULL DEFAULT 'unit',
    unit_price REAL NOT NULL CHECK(unit_price >= 0),
    reorder_point INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stock_levels (
    id VARCHAR(36) PRIMARY KEY NOT NULL,
    warehouse_id VARCHAR(36) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity >= 0),
    reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK(reserved_qty >= 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(warehouse_id, product_id),
    FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(36) PRIMARY KEY NOT NULL,
    entity_type VARCHAR(50) NOT NULL CHECK(entity_type IN ('warehouse','product','stock_level')),
    entity_id VARCHAR(36) NOT NULL,
    action VARCHAR(50) NOT NULL CHECK(action IN ('create','update','delete','adjust')),
    old_value TEXT,
    new_value TEXT,
    performed_by VARCHAR(100),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for query performance
CREATE UNIQUE INDEX IF NOT EXISTS idx_warehouses_name ON warehouses(name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
CREATE INDEX IF NOT EXISTS idx_stock_levels_warehouse ON stock_levels(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_stock_levels_product ON stock_levels(product_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_levels_compound ON stock_levels(warehouse_id, product_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
</file>

<file path="src/db/schema.ts">
import { sqliteTable, text, integer, real, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export const warehouses = sqliteTable('warehouses', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull().unique(),
  location: text('location').notNull(),
  capacity: integer('capacity').notNull(),
  createdAt: text('created_at').notNull().default('datetime(\'now\')'),
  updatedAt: text('updated_at').notNull().default('datetime(\'now\')'),
});

export const products = sqliteTable('products', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  sku: text('sku').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  unitOfMeasure: text('unit_of_measure').notNull().default('unit'),
  unitPrice: real('unit_price').notNull(),
  reorderPoint: integer('reorder_point').notNull().default(0),
  createdAt: text('created_at').notNull().default('datetime(\'now\')'),
  updatedAt: text('updated_at').notNull().default('datetime(\'now\')'),
});

export const stockLevels = sqliteTable('stock_levels', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  quantity: integer('quantity').notNull(),
  reservedQty: integer('reserved_qty').notNull().default(0),
  createdAt: text('created_at').notNull().default('datetime(\'now\')'),
  updatedAt: text('updated_at').notNull().default('datetime(\'now\')'),
}, (table) => ({
  warehouseProductUnique: uniqueIndex('idx_stock_levels_compound').on(table.warehouseId, table.productId),
  warehouseIdx: index('idx_stock_levels_warehouse').on(table.warehouseId),
  productIdx: index('idx_stock_levels_product').on(table.productId),
}));

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  action: text('action').notNull(),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  performedBy: text('performed_by'),
  createdAt: text('created_at').notNull().default('datetime(\'now\')'),
}, (table) => ({
  entityIdx: index('idx_audit_logs_entity').on(table.entityType, table.entityId),
  createdIdx: index('idx_audit_logs_created').on(table.createdAt),
}));
</file>

<file path="src/db/index.ts">
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_URL || path.join(__dirname, '../../inventory.db');

const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });
export { schema };
</file>

<file path="src/middleware/rateLimiter.ts">
import { Context, Next } from 'hono';
import { StatusCode } from 'hono/utils/http-status';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 100;

export async function rateLimiter(c: Context, next: Next): Promise<void> {
  const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown';
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now > entry.resetAt) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    await next();
    return;
  }

  entry.count++;
  if (entry.count > MAX_REQUESTS) {
    c.status(429 as StatusCode);
    c.json({ error: 'Too many requests. Please try again later.' });
    return;
  }

  await next();
}
</file>

<file path="src/middleware/errorHandler.ts">
import { Context } from 'hono';
import { StatusCode } from 'hono/utils/http-status';

export function globalErrorHandler(err: Error, c: Context) {
  console.error('Unhandled error:', err);
  const statusCode = (err as any).statusCode || 500;
  c.status(statusCode as StatusCode);
  return c.json({
    error: err.message || 'Internal Server Error',
    status: statusCode,
  });
}
</file>

<file path="src/routers/warehouseRouter.ts">
import { Hono } from 'hono';
import { z } from 'zod';
import { db, schema } from '../db/index.js';
import { eq } from 'drizzle-orm';

const app = new Hono();

const createWarehouseSchema = z.object({
  name: z.string().min(1).max(255),
  location: z.string().min(1).max(500),
  capacity: z.number().int().positive(),
});

app.post('/', async (c) => {
  const body = await c.req.json();
  const validationResult = createWarehouseSchema.safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const data = validationResult.data;
  const warehouse = {
    name: data.name,
    location: data.location,
    capacity: data.capacity,
  };

  const [created] = await db.insert(schema.warehouses).values(warehouse).returning();
  c.status(201);
  return c.json(created);
});

app.get('/', async (c) => {
  const warehouses = await db.select().from(schema.warehouses);
  return c.json(warehouses);
});

app.get('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [warehouse] = await db.select().from(schema.warehouses).where(eq(schema.warehouses.id, id));
  if (!warehouse) {
    c.status(404);
    return c.json({ error: 'Warehouse not found' });
  }
  return c.json(warehouse);
});

app.put('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const body = await c.req.json();
  const validationResult = createWarehouseSchema.partial().safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const [updated] = await db.update(schema.warehouses)
    .set({ ...validationResult.data, updatedAt: 'datetime(\'now\')' })
    .where(eq(schema.warehouses.id, id))
    .returning();
  if (!updated) {
    c.status(404);
    return c.json({ error: 'Warehouse not found' });
  }
  return c.json(updated);
});

app.delete('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [deleted] = await db.delete(schema.warehouses).where(eq(schema.warehouses.id, id)).returning();
  if (!deleted) {
    c.status(404);
    return c.json({ error: 'Warehouse not found' });
  }
  return c.json({ message: 'Deleted successfully' });
});

export default app;
</file>

<file path="src/routers/productRouter.ts">
import { Hono } from 'hono';
import { z } from 'zod';
import { db, schema } from '../db/index.js';
import { eq } from 'drizzle-orm';

const app = new Hono();

const createProductSchema = z.object({
  sku: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  unitOfMeasure: z.string().max(50).default('unit'),
  unitPrice: z.number().nonnegative(),
  reorderPoint: z.number().int().nonnegative().default(0),
});

app.post('/', async (c) => {
  const body = await c.req.json();
  const validationResult = createProductSchema.safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const data = validationResult.data;
  const product = {
    sku: data.sku,
    name: data.name,
    description: data.description || null,
    unitOfMeasure: data.unitOfMeasure || 'unit',
    unitPrice: data.unitPrice,
    reorderPoint: data.reorderPoint,
  };

  const [created] = await db.insert(schema.products).values(product).returning();
  c.status(201);
  return c.json(created);
});

app.get('/', async (c) => {
  const products = await db.select().from(schema.products);
  return c.json(products);
});

app.get('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [product] = await db.select().from(schema.products).where(eq(schema.products.id, id));
  if (!product) {
    c.status(404);
    return c.json({ error: 'Product not found' });
  }
  return c.json(product);
});

app.put('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const body = await c.req.json();
  const validationResult = createProductSchema.partial().safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const [updated] = await db.update(schema.products)
    .set({ ...validationResult.data, updatedAt: 'datetime(\'now\')' })
    .where(eq(schema.products.id, id))
    .returning();
  if (!updated) {
    c.status(404);
    return c.json({ error: 'Product not found' });
  }
  return c.json(updated);
});

app.delete('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [deleted] = await db.delete(schema.products).where(eq(schema.products.id, id)).returning();
  if (!deleted) {
    c.status(404);
    return c.json({ error: 'Product not found' });
  }
  return c.json({ message: 'Deleted successfully' });
});

export default app;
</file>

<file path="src/routers/stockLevelRouter.ts">
import { Hono } from 'hono';
import { z } from 'zod';
import { db, schema } from '../db/index.js';
import { eq, and } from 'drizzle-orm';

const app = new Hono();

const adjustStockSchema = z.object({
  warehouseId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int(),
});

app.post('/adjust', async (c) => {
  const body = await c.req.json();
  const validationResult = adjustStockSchema.safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const { warehouseId, productId, quantity } = validationResult.data;

  const [existing] = await db.select()
    .from(schema.stockLevels)
    .where(and(
      eq(schema.stockLevels.warehouseId, warehouseId),
      eq(schema.stockLevels.productId, productId)
    ));

  if (!existing) {
    const [created] = await db.insert(schema.stockLevels)
      .values({ warehouseId, productId, quantity: Math.max(0, quantity) })
      .returning();
    c.status(201);
    return c.json(created);
  }

  const newQuantity = existing.quantity + quantity;
  if (newQuantity < 0) {
    c.status(400);
    return c.json({ error: 'Insufficient stock' });
  }

  const [updated] = await db.update(schema.stockLevels)
    .set({ quantity: newQuantity, updatedAt: 'datetime(\'now\')' })
    .where(eq(schema.stockLevels.id, existing.id))
    .returning();
  return c.json(updated);
});

app.get('/', async (c) => {
  const stockLevels = await db.select().from(schema.stockLevels);
  return c.json(stockLevels);
});

app.get('/warehouse/:warehouseId', async (c) => {
  const warehouseId = c.req.param('warehouseId') || '';
  const stockLevels = await db.select()
    .from(schema.stockLevels)
    .where(eq(schema.stockLevels.warehouseId, warehouseId));
  return c.json(stockLevels);
});

app.get('/product/:productId', async (c) => {
  const productId = c.req.param('productId') || '';
  const stockLevels = await db.select()
    .from(schema.stockLevels)
    .where(eq(schema.stockLevels.productId, productId));
  return c.json(stockLevels);
});

export default app;
</file>

<file path="src/routers/auditLogRouter.ts">
import { Hono } from 'hono';
import { db, schema } from '../db/index.js';
import { eq, gte, lte, and } from 'drizzle-orm';

const app = new Hono();

app.get('/', async (c) => {
  const entityType = c.req.query('entityType');
  const entityId = c.req.query('entityId');
  const fromDate = c.req.query('from');
  const toDate = c.req.query('to');

  let query = db.select().from(schema.auditLogs);

  const conditions = [];
  if (entityType) conditions.push(eq(schema.auditLogs.entityType, entityType));
  if (entityId) conditions.push(eq(schema.auditLogs.entityId, entityId));
  if (fromDate) conditions.push(gte(schema.auditLogs.createdAt, fromDate));
  if (toDate) conditions.push(lte(schema.auditLogs.createdAt, toDate));

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const logs = await query;
  return c.json(logs);
});

app.get('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [log] = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.id, id));
  if (!log) {
    c.status(404);
    return c.json({ error: 'Audit log not found' });
  }
  return c.json(log);
});

export default app;
</file>

<file path="src/index.ts">
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { rateLimiter } from './middleware/rateLimiter.js';
import { globalErrorHandler } from './middleware/errorHandler.js';
import warehouseRouter from './routers/warehouseRouter.js';
import productRouter from './routers/productRouter.js';
import stockLevelRouter from './routers/stockLevelRouter.js';
import auditLogRouter from './routers/auditLogRouter.js';

const app = new Hono();

app.use('*', cors());
app.use('*', rateLimiter);
app.onError(globalErrorHandler);

app.route('/api/warehouses', warehouseRouter);
app.route('/api/products', productRouter);
app.route('/api/stock-levels', stockLevelRouter);
app.route('/api/audit-logs', auditLogRouter);

app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

const port = parseInt(process.env.PORT || '3000', 10);

serve({
  fetch: app.fetch,
  port,
}, (info) => {
  console.log(`Server running on http://localhost:${info.port}`);
});
</file>

<file path="src/seed.ts">
import { db, schema } from './db/index.js';
import { v4 as uuidv4 } from 'uuid';

async function seed() {
  console.log('Seeding database...');

  // Clear existing data
  await db.delete(schema.auditLogs);
  await db.delete(schema.stockLevels);
  await db.delete(schema.products);
  await db.delete(schema.warehouses);

  // Seed warehouses
  const warehouse1Id = uuidv4();
  const warehouse2Id = uuidv4();
  await db.insert(schema.warehouses).values([
    { id: warehouse1Id, name: 'Main Warehouse', location: '123 Industrial Blvd', capacity: 10000 },
    { id: warehouse2Id, name: 'Secondary Warehouse', location: '456 Commerce St', capacity: 5000 },
  ]);

  // Seed products
  const product1Id = uuidv4();
  const product2Id = uuidv4();
  const product3Id = uuidv4();
  await db.insert(schema.products).values([
    { id: product1Id, sku: 'SKU-001', name: 'Widget A', description: 'Standard widget', unitOfMeasure: 'unit', unitPrice: 9.99, reorderPoint: 50 },
    { id: product2Id, sku: 'SKU-002', name: 'Gadget B', description: 'Electronic gadget', unitOfMeasure: 'piece', unitPrice: 24.99, reorderPoint: 25 },
    { id: product3Id, sku: 'SKU-003', name: 'Component C', description: 'Spare component', unitOfMeasure: 'kg', unitPrice: 5.49, reorderPoint: 100 },
  ]);

  // Seed stock levels
  await db.insert(schema.stockLevels).values([
    { id: uuidv4(), warehouseId: warehouse1Id, productId: product1Id, quantity: 200, reservedQty: 10 },
    { id: uuidv4(), warehouseId: warehouse1Id, productId: product2Id, quantity: 75, reservedQty: 5 },
    { id: uuidv4(), warehouseId: warehouse2Id, productId: product1Id, quantity: 50, reservedQty: 0 },
    { id: uuidv4(), warehouseId: warehouse2Id, productId: product3Id, quantity: 300, reservedQty: 20 },
  ]);

  // Seed audit logs
  await db.insert(schema.auditLogs).values([
    { id: uuidv4(), entityType: 'warehouse', entityId: warehouse1Id, action: 'create', oldValue: null, newValue: JSON.stringify({ name: 'Main Warehouse' }), performedBy: 'seed-script' },
    { id: uuidv4(), entityType: 'product', entityId: product1Id, action: 'create', oldValue: null, newValue: JSON.stringify({ sku: 'SKU-001', name: 'Widget A' }), performedBy: 'seed-script' },
    { id: uuidv4(), entityType: 'stock_level', entityId: product1Id, action: 'adjust', oldValue: null, newValue: JSON.stringify({ quantity: 200 }), performedBy: 'seed-script' },
  ]);

  console.log('Seed completed successfully!');
}

seed().catch(console.error);
</file>

<file path=".env">
DATABASE_URL=./inventory.db
PORT=3000
</file>