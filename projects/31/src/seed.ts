import { db } from "./config/database";
import { warehouses, products, stockLevels, auditLogs, users } from "./schema";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";

async function seed() {
  console.log("Starting database seed...");

  const now = new Date().toISOString();

  // Create admin user
  const adminId = uuidv4();
  const passwordHash = await bcrypt.hash("admin123", 10);

  await db.insert(users).values({
    id: adminId,
    email: "admin@inventory.com",
    passwordHash: passwordHash,
    name: "Admin User",
    role: "admin",
    createdAt: now,
    updatedAt: now,
  }).run();

  console.log("Created admin user");

  // Create warehouses
  const warehouse1Id = uuidv4();
  const warehouse2Id = uuidv4();

  await db.insert(warehouses).values({
    id: warehouse1Id,
    name: "Main Warehouse",
    location: "123 Industrial Blvd, Chicago, IL",
    capacity: 10000,
    createdAt: now,
    updatedAt: now,
  }).run();

  await db.insert(warehouses).values({
    id: warehouse2Id,
    name: "East Coast Distribution",
    location: "456 Harbor Drive, Newark, NJ",
    capacity: 15000,
    createdAt: now,
    updatedAt: now,
  }).run();

  console.log("Created warehouses");

  // Create products
  const product1Id = uuidv4();
  const product2Id = uuidv4();
  const product3Id = uuidv4();

  await db.insert(products).values({
    id: product1Id,
    sku: "LAPTOP-001",
    name: "Business Laptop Pro",
    description: "High-performance laptop for professionals",
    unitOfMeasure: "unit",
    unitPrice: 1299.99,
    reorderPoint: 10,
    createdAt: now,
    updatedAt: now,
  }).run();

  await db.insert(products).values({
    id: product2Id,
    sku: "MONITOR-001",
    name: "27-inch 4K Monitor",
    description: "Ultra HD monitor for design work",
    unitOfMeasure: "unit",
    unitPrice: 499.99,
    reorderPoint: 15,
    createdAt: now,
    updatedAt: now,
  }).run();

  await db.insert(products).values({
    id: product3Id,
    sku: "KEYBOARD-001",
    name: "Mechanical Keyboard",
    description: "Wireless mechanical keyboard",
    unitOfMeasure: "unit",
    unitPrice: 149.99,
    reorderPoint: 20,
    createdAt: now,
    updatedAt: now,
  }).run();

  console.log("Created products");

  // Create stock levels
  await db.insert(stockLevels).values({
    id: uuidv4(),
    warehouseId: warehouse1Id,
    productId: product1Id,
    quantity: 50,
    createdAt: now,
    updatedAt: now,
  }).run();

  await db.insert(stockLevels).values({
    id: uuidv4(),
    warehouseId: warehouse1Id,
    productId: product2Id,
    quantity: 30,
    createdAt: now,
    updatedAt: now,
  }).run();

  await db.insert(stockLevels).values({
    id: uuidv4(),
    warehouseId: warehouse2Id,
    productId: product1Id,
    quantity: 25,
    createdAt: now,
    updatedAt: now,
  }).run();

  await db.insert(stockLevels).values({
    id: uuidv4(),
    warehouseId: warehouse2Id,
    productId: product3Id,
    quantity: 100,
    createdAt: now,
    updatedAt: now,
  }).run();

  console.log("Created stock levels");

  // Create audit logs
  await db.insert(auditLogs).values({
    id: uuidv4(),
    entityType: "warehouse",
    entityId: warehouse1Id,
    action: "CREATE",
    changes: JSON.stringify({ name: "Main Warehouse", location: "123 Industrial Blvd, Chicago, IL", capacity: 10000 }),
    performedBy: adminId,
    timestamp: now,
    createdAt: now,
  }).run();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    entityType: "warehouse",
    entityId: warehouse2Id,
    action: "CREATE",
    changes: JSON.stringify({ name: "East Coast Distribution", location: "456 Harbor Drive, Newark, NJ", capacity: 15000 }),
    performedBy: adminId,
    timestamp: now,
    createdAt: now,
  }).run();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    entityType: "product",
    entityId: product1Id,
    action: "CREATE",
    changes: JSON.stringify({ sku: "LAPTOP-001", name: "Business Laptop Pro", unitPrice: 1299.99 }),
    performedBy: adminId,
    timestamp: now,
    createdAt: now,
  }).run();

  console.log("Created audit logs");
  console.log("Seed completed successfully!");
  console.log("\nAdmin credentials:");
  console.log("  Email: admin@inventory.com");
  console.log("  Password: admin123");
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});