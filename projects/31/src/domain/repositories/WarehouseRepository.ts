import { eq } from "drizzle-orm";
import { db } from "../../config/database";
import { warehouses } from "../../schema";
import { Warehouse, WarehouseData } from "../entities/Warehouse";

export class WarehouseRepository {
  async findAll(): Promise<Warehouse[]> {
    const rows = await db.select().from(warehouses).all();
    return rows.map((row) => {
      const id: string = row.id;
      const name: string = row.name;
      const location: string = row.location;
      const capacity: number = row.capacity;
      const createdAt: string = row.createdAt;
      const updatedAt: string = row.updatedAt;
      return new Warehouse({ id, name, location, capacity, createdAt, updatedAt });
    });
  }

  async findById(id: string): Promise<Warehouse | null> {
    const rows = await db.select().from(warehouses).where(eq(warehouses.id, id)).all();
    if (rows.length === 0) return null;
    const row = rows[0];
    return new Warehouse({
      id: row.id,
      name: row.name,
      location: row.location,
      capacity: row.capacity,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async create(data: Omit<WarehouseData, "createdAt" | "updatedAt">): Promise<Warehouse> {
    const warehouse = Warehouse.create(data);
    await db.insert(warehouses).values({
      id: warehouse.id,
      name: warehouse.name,
      location: warehouse.location,
      capacity: warehouse.capacity,
      createdAt: warehouse.createdAt,
      updatedAt: warehouse.updatedAt,
    }).run();
    return warehouse;
  }

  async update(id: string, data: Partial<Omit<WarehouseData, "id" | "createdAt" | "updatedAt">>): Promise<Warehouse | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const updateData: Record<string, string | number> = { updatedAt: now };

    if (data.name !== undefined) updateData.name = data.name;
    if (data.location !== undefined) updateData.location = data.location;
    if (data.capacity !== undefined) updateData.capacity = data.capacity;

    await db.update(warehouses).set(updateData).where(eq(warehouses.id, id)).run();
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(warehouses).where(eq(warehouses.id, id)).run();
    return result.changes > 0;
  }
}