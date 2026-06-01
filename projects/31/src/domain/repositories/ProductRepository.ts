import { eq } from "drizzle-orm";
import { db } from "../../config/database";
import { products } from "../../schema";
import { Product, ProductData } from "../entities/Product";

export class ProductRepository {
  async findAll(): Promise<Product[]> {
    const rows = await db.select().from(products).all();
    return rows.map((row) => {
      return new Product({
        id: row.id,
        sku: row.sku,
        name: row.name,
        description: row.description,
        unitOfMeasure: row.unitOfMeasure || "unit",
        unitPrice: row.unitPrice,
        reorderPoint: row.reorderPoint,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });
    });
  }

  async findById(id: string): Promise<Product | null> {
    const rows = await db.select().from(products).where(eq(products.id, id)).all();
    if (rows.length === 0) return null;
    const row = rows[0];
    return new Product({
      id: row.id,
      sku: row.sku,
      name: row.name,
      description: row.description,
      unitOfMeasure: row.unitOfMeasure || "unit",
      unitPrice: row.unitPrice,
      reorderPoint: row.reorderPoint,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async findBySku(sku: string): Promise<Product | null> {
    const rows = await db.select().from(products).where(eq(products.sku, sku)).all();
    if (rows.length === 0) return null;
    const row = rows[0];
    return new Product({
      id: row.id,
      sku: row.sku,
      name: row.name,
      description: row.description,
      unitOfMeasure: row.unitOfMeasure || "unit",
      unitPrice: row.unitPrice,
      reorderPoint: row.reorderPoint,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async create(data: Omit<ProductData, "createdAt" | "updatedAt">): Promise<Product> {
    const product = Product.create(data);
    await db.insert(products).values({
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      unitOfMeasure: product.unitOfMeasure,
      unitPrice: product.unitPrice,
      reorderPoint: product.reorderPoint,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    }).run();
    return product;
  }

  async update(id: string, data: Partial<Omit<ProductData, "id" | "createdAt" | "updatedAt">>): Promise<Product | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const updateData: Record<string, string | number | null> = { updatedAt: now };

    if (data.sku !== undefined) updateData.sku = data.sku;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.unitOfMeasure !== undefined) updateData.unitOfMeasure = data.unitOfMeasure;
    if (data.unitPrice !== undefined) updateData.unitPrice = data.unitPrice;
    if (data.reorderPoint !== undefined) updateData.reorderPoint = data.reorderPoint;

    await db.update(products).set(updateData).where(eq(products.id, id)).run();
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(products).where(eq(products.id, id)).run();
    return result.changes > 0;
  }
}