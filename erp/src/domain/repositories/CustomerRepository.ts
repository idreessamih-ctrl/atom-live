import { query } from '../../config/database';
import { Customer, CustomerSchema } from '../entities/Customer';
import { v4 as uuidv4 } from "uuid";

export class CustomerRepository {
  public async findAll(companyId: string, options?: { status?: string; search?: string }): Promise<Customer[]> {
    let sql = `SELECT * FROM customers WHERE company_id = $1 AND deleted_at IS NULL`;
    const params: unknown[] = [companyId];
    let paramIndex = 2;

    if (options?.status) {
      sql += ` AND status = $${paramIndex++}`;
      params.push(options.status);
    }
    if (options?.search) {
      sql += ` AND (first_name ILIKE $${paramIndex} OR last_name ILIKE $${paramIndex} OR company_name ILIKE $${paramIndex} OR email ILIKE $${paramIndex} OR customer_code ILIKE $${paramIndex})`;
      params.push(`%${options.search}%`);
      paramIndex++;
    }

    sql += " ORDER BY created_at DESC";
    const result = await query(sql, params);
    return result.rows.map((row) => new Customer(this.mapRowToCustomer(row)));
  }

  public async findById(customerId: string): Promise<Customer | null> {
    const result = await query(
      `SELECT * FROM customers WHERE customer_id = $1 AND deleted_at IS NULL`,
      [customerId]
    );
    if (result.rows.length === 0) return null;
    return new Customer(this.mapRowToCustomer(result.rows[0]));
  }

  public async findByEmail(email: string, companyId: string): Promise<Customer | null> {
    const result = await query(
      `SELECT * FROM customers WHERE email = $1 AND company_id = $2 AND deleted_at IS NULL`,
      [email, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Customer(this.mapRowToCustomer(result.rows[0]));
  }

  public async findByCode(customerCode: string, companyId: string): Promise<Customer | null> {
    const result = await query(
      `SELECT * FROM customers WHERE customer_code = $1 AND company_id = $2 AND deleted_at IS NULL`,
      [customerCode, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Customer(this.mapRowToCustomer(result.rows[0]));
  }

  public async create(customerData: Omit<Customer, 'toJSON'>): Promise<Customer> {
    const customerId = uuidv4();
    const now = new Date().toISOString();

    const result = await query(
      `INSERT INTO customers (customer_id, company_id, customer_code, customer_type, first_name, last_name, 
        company_name, email, phone, mobile, website, tax_id, registration_number, 
        billing_address_line1, billing_address_line2, billing_city, billing_state, billing_postal_code, billing_country,
        shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_postal_code, shipping_country,
        credit_limit, payment_terms, currency, notes, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32)
       RETURNING *`,
      [
        customerId,
        customerData.companyId,
        customerData.customerCode,
        customerData.customerType,
        customerData.firstName,
        customerData.lastName,
        customerData.companyName,
        customerData.email,
        customerData.phone,
        customerData.mobile,
        customerData.website,
        customerData.taxId,
        customerData.registrationNumber,
        customerData.billingAddressLine1,
        customerData.billingAddressLine2,
        customerData.billingCity,
        customerData.billingState,
        customerData.billingPostalCode,
        customerData.billingCountry,
        customerData.shippingAddressLine1,
        customerData.shippingAddressLine2,
        customerData.shippingCity,
        customerData.shippingState,
        customerData.shippingPostalCode,
        customerData.shippingCountry,
        customerData.creditLimit,
        customerData.paymentTerms,
        customerData.currency,
        customerData.notes,
        customerData.status,
        now,
        now,
      ]
    );

    return new Customer(this.mapRowToCustomer(result.rows[0]));
  }

  public async update(customerId: string, customerData: Partial<Customer>): Promise<Customer | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    const fieldMappings: Record<string, string> = {
      customerCode: "customer_code",
      customerType: "customer_type",
      firstName: "first_name",
      lastName: "last_name",
      companyName: "company_name",
      email: "email",
      phone: "phone",
      mobile: "mobile",
      website: "website",
      taxId: "tax_id",
      registrationNumber: "registration_number",
      billingAddressLine1: "billing_address_line1",
      billingAddressLine2: "billing_address_line2",
      billingCity: "billing_city",
      billingState: "billing_state",
      billingPostalCode: "billing_postal_code",
      billingCountry: "billing_country",
      shippingAddressLine1: "shipping_address_line1",
      shippingAddressLine2: "shipping_address_line2",
      shippingCity: "shipping_city",
      shippingState: "shipping_state",
      shippingPostalCode: "shipping_postal_code",
      shippingCountry: "shipping_country",
      creditLimit: "credit_limit",
      paymentTerms: "payment_terms",
      currency: "currency",
      notes: "notes",
      status: "status",
    };

    for (const [key, dbField] of Object.entries(fieldMappings)) {
      if ((customerData as Record<string, unknown>)[key] !== undefined) {
        fields.push(`${dbField} = $${paramIndex++}`);
        values.push((customerData as Record<string, unknown>)[key]);
      }
    }

    if (fields.length === 0) return this.findById(customerId);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(customerId);

    const result = await query(
      `UPDATE customers SET ${fields.join(", ")} WHERE customer_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      values
    );

    if (result.rows.length === 0) return null;
    return new Customer(this.mapRowToCustomer(result.rows[0]));
  }

  public async softDelete(customerId: string): Promise<boolean> {
    const result = await query(
      `UPDATE customers SET deleted_at = $1, updated_at = $1 WHERE customer_id = $2 AND deleted_at IS NULL`,
      [new Date().toISOString(), customerId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  private mapRowToCustomer(row: Record<string, unknown>): Customer {
    return CustomerSchema.parse({
      customerId: row.customer_id,
      companyId: row.company_id,
      customerCode: row.customer_code,
      customerType: row.customer_type,
      firstName: row.first_name,
      lastName: row.last_name,
      companyName: row.company_name,
      email: row.email,
      phone: row.phone,
      mobile: row.mobile,
      website: row.website,
      taxId: row.tax_id,
      registrationNumber: row.registration_number,
      billingAddressLine1: row.billing_address_line1,
      billingAddressLine2: row.billing_address_line2,
      billingCity: row.billing_city,
      billingState: row.billing_state,
      billingPostalCode: row.billing_postal_code,
      billingCountry: row.billing_country,
      shippingAddressLine1: row.shipping_address_line1,
      shippingAddressLine2: row.shipping_address_line2,
      shippingCity: row.shipping_city,
      shippingState: row.shipping_state,
      shippingPostalCode: row.shipping_postal_code,
      shippingCountry: row.shipping_country,
      creditLimit: parseFloat(row.credit_limit as string),
      paymentTerms: row.payment_terms,
      currency: row.currency,
      notes: row.notes,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    });
  }
}

export const customerRepository = new CustomerRepository();