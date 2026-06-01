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