import { eq, and } from "drizzle-orm";
import { db } from "../../config/database";
import { stockLevels } from "../../schema";
import { StockLevel, StockLevelData } from "../entities/StockLevel";

export class StockLevelRepository {
  async findAll(): Promise<StockLevel[]> {
    const rows = await db.select().from(stockLevels).all();
    return rows.map((row) => {
      return new StockLevel({
        id: row.id,
        warehouseId: row.warehouseId,
        productId: row.productId,
        quantity: row.quantity,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });
    });
  }

  async findById(id: string): Promise<StockLevel | null> {
    const rows = await db.select().from(stockLevels).where(eq(stockLevels.id, id)).all();
    if (rows.length === 0) return null;
    const row = rows[0];
    return new StockLevel({
      id: row.id,
      warehouseId: row.warehouseId,
      productId: row.productId,
      quantity: row.quantity,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async findByWarehouseAndProduct(warehouseId: string, productId: string): Promise<StockLevel | null> {
    const rows = await db.select()
      .from(stockLevels)
      .where(and(
        eq(stockLevels.warehouseId, warehouseId),
        eq(stockLevels.productId, productId)
      ))
      .all();
    if (rows.length === 0) return null;
    const row = rows[0];
    return new StockLevel({
      id: row.id,
      warehouseId: row.warehouseId,
      productId: row.productId,
      quantity: row.quantity,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async findByWarehouse(warehouseId: string): Promise<StockLevel[]> {
    const rows = await db.select()
      .from(stockLevels)
      .where(eq(stockLevels.warehouseId, warehouseId))
      .all();
    return rows.map((row) => {
      return new StockLevel({
        id: row.id,
        warehouseId: row.warehouseId,
        productId: row.productId,
        quantity: row.quantity,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });
    });
  }

  async findByProduct(productId: string): Promise<StockLevel[]> {
    const rows = await db.select()
      .from(stockLevels)
      .where(eq(stockLevels.productId, productId))
      .all();
    return rows.map((row) => {
      return new StockLevel({
        id: row.id,
        warehouseId: row.warehouseId,
        productId: row.productId,
        quantity: row.quantity,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });
    });
  }

  async create(data: Omit<StockLevelData, "createdAt" | "updatedAt">): Promise<StockLevel> {
    const stockLevel = StockLevel.create(data);
    await db.insert(stockLevels).values({
      id: stockLevel.id,
      warehouseId: stockLevel.warehouseId,
      productId: stockLevel.productId,
      quantity: stockLevel.quantity,
      createdAt: stockLevel.createdAt,
      updatedAt: stockLevel.updatedAt,
    }).run();
    return stockLevel;
  }

  async update(id: string, data: Partial<Omit<StockLevelData, "id" | "createdAt" | "updatedAt">>): Promise<StockLevel | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const updateData: Record<string, string | number> = { updatedAt: now };

    if (data.quantity !== undefined) updateData.quantity = data.quantity;

    await db.update(stockLevels).set(updateData).where(eq(stockLevels.id, id)).run();
    return this.findById(id);
  }

  async adjustQuantity(id: string, adjustment: number): Promise<StockLevel | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const newQuantity = existing.quantity + adjustment;
    if (newQuantity < 0) return null;

    return this.update(id, { quantity: newQuantity });
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(stockLevels).where(eq(stockLevels.id, id)).run();
    return result.changes > 0;
  }
}