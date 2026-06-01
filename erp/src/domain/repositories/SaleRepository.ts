import { query } from '../../config/database';
import { Sale, SaleSchema } from '../entities/Sale';
import { v4 as uuidv4 } from "uuid";

export class SaleRepository {
  public async findAll(companyId: string, options?: { status?: string; customerId?: string }): Promise<Sale[]> {
    let sql = `SELECT so.*, c.first_name || ' ' || c.last_name as customer_name 
               FROM sales_orders so 
               JOIN customers c ON so.customer_id = c.customer_id 
               WHERE so.company_id = $1 AND so.deleted_at IS NULL`;
    const params: unknown[] = [companyId];
    let paramIndex = 2;

    if (options?.status) {
      sql += ` AND so.status = $${paramIndex++}`;
      params.push(options.status);
    }
    if (options?.customerId) {
      sql += ` AND so.customer_id = $${paramIndex++}`;
      params.push(options.customerId);
    }

    sql += " ORDER BY so.created_at DESC";
    const result = await query(sql, params);
    return result.rows.map((row) => new Sale(this.mapRowToSale(row)));
  }

  public async findById(salesOrderId: string): Promise<Sale | null> {
    const result = await query(
      `SELECT so.*, c.first_name || ' ' || c.last_name as customer_name 
       FROM sales_orders so 
       JOIN customers c ON so.customer_id = c.customer_id 
       WHERE so.sales_order_id = $1 AND so.deleted_at IS NULL`,
      [salesOrderId]
    );
    if (result.rows.length === 0) return null;

    const itemsResult = await query(
      `SELECT soi.*, p.product_name, p.product_code 
       FROM sales_order_items soi 
       JOIN products p ON soi.product_id = p.product_id 
       WHERE soi.sales_order_id = $1`,
      [salesOrderId]
    );

    const sale = new Sale(this.mapRowToSale(result.rows[0]));
    (sale as Record<string, unknown>).items = itemsResult.rows.map((item) => ({
      productId: item.product_id,
      quantity: parseFloat(item.quantity as string),
      unitPrice: parseFloat(item.unit_price as string),
      discountPercent: parseFloat(item.discount_percent as string),
      discountAmount: parseFloat(item.discount_amount as string),
      taxPercent: parseFloat(item.tax_percent as string),
      taxAmount: parseFloat(item.tax_amount as string),
      totalPrice: parseFloat(item.total_price as string),
      notes: item.notes,
    }));

    return sale;
  }

  public async findByOrderNumber(orderNumber: string, companyId: string): Promise<Sale | null> {
    const result = await query(
      `SELECT so.*, c.first_name || ' ' || c.last_name as customer_name 
       FROM sales_orders so 
       JOIN customers c ON so.customer_id = c.customer_id 
       WHERE so.order_number = $1 AND so.company_id = $2 AND so.deleted_at IS NULL`,
      [orderNumber, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Sale(this.mapRowToSale(result.rows[0]));
  }

  public async create(saleData: Omit<Sale, 'toJSON'>): Promise<Sale> {
    const salesOrderId = uuidv4();
    const now = new Date().toISOString();

    const result = await query(
      `INSERT INTO sales_orders (sales_order_id, company_id, customer_id, order_number, order_date, 
        expected_ship_date, actual_ship_date, expected_delivery_date, actual_delivery_date, status, 
        subtotal, tax_amount, discount_amount, total_amount, currency, payment_terms, payment_status, 
        shipping_method, shipping_cost, notes, terms_and_conditions, created_by, approved_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
       RETURNING *`,
      [
        salesOrderId,
        saleData.companyId,
        saleData.customerId,
        saleData.orderNumber,
        saleData.orderDate,
        saleData.expectedShipDate,
        saleData.actualShipDate,
        saleData.expectedDeliveryDate,
        saleData.actualDeliveryDate,
        saleData.status,
        saleData.subtotal,
        saleData.taxAmount,
        saleData.discountAmount,
        saleData.totalAmount,
        saleData.currency,
        saleData.paymentTerms,
        saleData.paymentStatus,
        saleData.shippingMethod,
        saleData.shippingCost,
        saleData.notes,
        saleData.termsAndConditions,
        saleData.createdBy,
        saleData.approvedBy,
        now,
        now,
      ]
    );

    const sale = new Sale(this.mapRowToSale(result.rows[0]));

    if (saleData.items && saleData.items.length > 0) {
      for (const item of saleData.items) {
        const itemId = uuidv4();
        await query(
          `INSERT INTO sales_order_items (order_item_id, sales_order_id, product_id, quantity, unit_price, 
            discount_percent, discount_amount, tax_percent, tax_amount, total_price, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            itemId,
            salesOrderId,
            item.productId,
            item.quantity,
            item.unitPrice,
            item.discountPercent,
            item.discountAmount,
            item.taxPercent,
            item.taxAmount,
            item.totalPrice,
            item.notes,
          ]
        );
      }
    }

    return sale;
  }

  public async updateStatus(salesOrderId: string, status: string, userId?: string): Promise<Sale | null> {
    const now = new Date().toISOString();
    const updateFields: string[] = [`status = $1`, `updated_at = $2`];
    const params: unknown[] = [status, now];

    if (status === "shipped") {
      updateFields.push(`actual_ship_date = CURRENT_DATE`);
    }
    if (status === "paid") {
      updateFields.push(`payment_status = 'paid'`);
    }
    if (userId) {
      updateFields.push(`approved_by = $${params.length + 1}`);
      params.push(userId);
    }

    params.push(salesOrderId);

    const result = await query(
      `UPDATE sales_orders SET ${updateFields.join(", ")} WHERE sales_order_id = $${params.length} AND deleted_at IS NULL RETURNING *`,
      params
    );

    if (result.rows.length === 0) return null;
    return new Sale(this.mapRowToSale(result.rows[0]));
  }

  public async softDelete(salesOrderId: string): Promise<boolean> {
    const result = await query(
      `UPDATE sales_orders SET deleted_at = $1, updated_at = $1 WHERE sales_order_id = $2 AND deleted_at IS NULL`,
      [new Date().toISOString(), salesOrderId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  public async getSalesSummary(companyId: string, startDate?: string, endDate?: string): Promise<Record<string, unknown>> {
    let sql = `SELECT COUNT(*) as total_orders, 
                      COALESCE(SUM(total_amount), 0) as total_revenue,
                      COALESCE(AVG(total_amount), 0) as average_order_value
               FROM sales_orders 
               WHERE company_id = $1 AND deleted_at IS NULL AND status NOT IN ('draft', 'cancelled')`;
    const params: unknown[] = [companyId];
    let paramIndex = 2;

    if (startDate) {
      sql += ` AND order_date >= $${paramIndex++}`;
      params.push(startDate);
    }
    if (endDate) {
      sql += ` AND order_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    const result = await query(sql, params);
    return result.rows[0] ?? {};
  }

  private mapRowToSale(row: Record<string, unknown>): Sale {
    return SaleSchema.parse({
      salesOrderId: row.sales_order_id,
      companyId: row.company_id,
      customerId: row.customer_id,
      orderNumber: row.order_number,
      orderDate: row.order_date,
      expectedShipDate: row.expected_ship_date,
      actualShipDate: row.actual_ship_date,
      expectedDeliveryDate: row.expected_delivery_date,
      actualDeliveryDate: row.actual_delivery_date,
      status: row.status,
      subtotal: parseFloat(row.subtotal as string),
      taxAmount: parseFloat(row.tax_amount as string),
      discountAmount: parseFloat(row.discount_amount as string),
      totalAmount: parseFloat(row.total_amount as string),
      currency: row.currency,
      paymentTerms: row.payment_terms,
      paymentStatus: row.payment_status,
      shippingMethod: row.shipping_method,
      shippingCost: parseFloat(row.shipping_cost as string),
      notes: row.notes,
      termsAndConditions: row.terms_and_conditions,
      createdBy: row.created_by,
      approvedBy: row.approved_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    });
  }
}

export const saleRepository = new SaleRepository();