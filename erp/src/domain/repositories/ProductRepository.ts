import { query } from '../../config/database';
import { Product, ProductSchema } from '../entities/Product';
import { v4 as uuidv4 } from "uuid";

export class ProductRepository {
  public async findAll(companyId: string, options?: { categoryId?: string; isActive?: boolean }): Promise<Product[]> {
    let sql = `SELECT p.*, c.category_name 
               FROM products p 
               LEFT JOIN categories c ON p.category_id = c.category_id 
               WHERE p.company_id = $1 AND p.deleted_at IS NULL`;
    const params: unknown[] = [companyId];
    let paramIndex = 2;

    if (options?.categoryId) {
      sql += ` AND p.category_id = $${paramIndex++}`;
      params.push(options.categoryId);
    }
    if (options?.isActive !== undefined) {
      sql += ` AND p.is_active = $${paramIndex++}`;
      params.push(options.isActive);
    }

    sql += " ORDER BY p.product_name ASC";
    const result = await query(sql, params);
    return result.rows.map((row) => new Product(this.mapRowToProduct(row)));
  }

  public async findById(productId: string): Promise<Product | null> {
    const result = await query(
      `SELECT p.*, c.category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.category_id 
       WHERE p.product_id = $1 AND p.deleted_at IS NULL`,
      [productId]
    );
    if (result.rows.length === 0) return null;
    return new Product(this.mapRowToProduct(result.rows[0]));
  }

  public async findByCode(productCode: string, companyId: string): Promise<Product | null> {
    const result = await query(
      `SELECT p.*, c.category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.category_id 
       WHERE p.product_code = $1 AND p.company_id = $2 AND p.deleted_at IS NULL`,
      [productCode, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Product(this.mapRowToProduct(result.rows[0]));
  }

  public async findBySku(sku: string, companyId: string): Promise<Product | null> {
    const result = await query(
      `SELECT p.*, c.category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.category_id 
       WHERE p.sku = $1 AND p.company_id = $2 AND p.deleted_at IS NULL`,
      [sku, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Product(this.mapRowToProduct(result.rows[0]));
  }

  public async create(productData: Omit<Product, 'toJSON'>): Promise<Product> {
    const productId = uuidv4();
    const now = new Date().toISOString();

    const result = await query(
      `INSERT INTO products (product_id, company_id, category_id, product_code, product_name, product_description, 
        unit_of_measure, purchase_price, selling_price, cost_price, reorder_point, reorder_quantity, 
        barcode, sku, weight, weight_unit, dimensions, is_taxable, tax_rate, is_active, image_url, notes, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
       RETURNING *`,
      [
        productId,
        productData.companyId,
        productData.categoryId,
        productData.productCode,
        productData.productName,
        productData.productDescription,
        productData.unitOfMeasure,
        productData.purchasePrice,
        productData.sellingPrice,
        productData.costPrice,
        productData.reorderPoint,
        productData.reorderQuantity,
        productData.barcode,
        productData.sku,
        productData.weight,
        productData.weightUnit,
        productData.dimensions,
        productData.isTaxable,
        productData.taxRate,
        productData.isActive,
        productData.imageUrl,
        productData.notes,
        now,
        now,
      ]
    );

    return new Product(this.mapRowToProduct(result.rows[0]));
  }

  public async update(productId: string, productData: Partial<Product>): Promise<Product | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    const fieldMappings: Record<string, string> = {
      categoryId: "category_id",
      productCode: "product_code",
      productName: "product_name",
      productDescription: "product_description",
      unitOfMeasure: "unit_of_measure",
      purchasePrice: "purchase_price",
      sellingPrice: "selling_price",
      costPrice: "cost_price",
      reorderPoint: "reorder_point",
      reorderQuantity: "reorder_quantity",
      barcode: "barcode",
      sku: "sku",
      weight: "weight",
      weightUnit: "weight_unit",
      dimensions: "dimensions",
      isTaxable: "is_taxable",
      taxRate: "tax_rate",
      isActive: "is_active",
      imageUrl: "image_url",
      notes: "notes",
    };

    for (const [key, dbField] of Object.entries(fieldMappings)) {
      if ((productData as Record<string, unknown>)[key] !== undefined) {
        fields.push(`${dbField} = $${paramIndex++}`);
        values.push((productData as Record<string, unknown>)[key]);
      }
    }

    if (fields.length === 0) return this.findById(productId);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(productId);

    const result = await query(
      `UPDATE products SET ${fields.join(", ")} WHERE product_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      values
    );

    if (result.rows.length === 0) return null;
    return new Product(this.mapRowToProduct(result.rows[0]));
  }

  public async softDelete(productId: string): Promise<boolean> {
    const result = await query(
      `UPDATE products SET deleted_at = $1, updated_at = $1 WHERE product_id = $2 AND deleted_at IS NULL`,
      [new Date().toISOString(), productId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  public async getStockLevel(productId: string, warehouseId?: string): Promise<number> {
    let sql = `SELECT COALESCE(SUM(CASE 
      WHEN movement_type IN ('receipt', 'transfer_in', 'adjustment_up', 'return') THEN quantity 
      WHEN movement_type IN ('issue', 'transfer_out', 'adjustment_down') THEN -quantity 
      ELSE 0 END), 0) as stock_level 
      FROM stock_movements WHERE product_id = $1`;
    const params: unknown[] = [productId];

    if (warehouseId) {
      sql += " AND warehouse_id = $2";
      params.push(warehouseId);
    }

    const result = await query(sql, params);
    return parseFloat(result.rows[0]?.stock_level ?? "0");
  }

  private mapRowToProduct(row: Record<string, unknown>): Product {
    return ProductSchema.parse({
      productId: row.product_id,
      companyId: row.company_id,
      categoryId: row.category_id,
      productCode: row.product_code,
      productName: row.product_name,
      productDescription: row.product_description,
      unitOfMeasure: row.unit_of_measure,
      purchasePrice: parseFloat(row.purchase_price as string),
      sellingPrice: parseFloat(row.selling_price as string),
      costPrice: parseFloat(row.cost_price as string),
      reorderPoint: row.reorder_point,
      reorderQuantity: row.reorder_quantity,
      barcode: row.barcode,
      sku: row.sku,
      weight: row.weight ? parseFloat(row.weight as string) : null,
      weightUnit: row.weight_unit,
      dimensions: row.dimensions,
      isTaxable: row.is_taxable,
      taxRate: parseFloat(row.tax_rate as string),
      isActive: row.is_active,
      imageUrl: row.image_url,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    });
  }
}

export const productRepository = new ProductRepository();