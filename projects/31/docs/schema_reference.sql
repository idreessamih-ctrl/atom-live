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