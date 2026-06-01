import { BaseEntity } from '../../../core/entities/BaseEntity';
import { z } from 'zod';
import { Decimal } from 'decimal.js';

export type SalesOrderStatus = 
  | 'draft' 
  | 'confirmed' 
  | 'shipped' 
  | 'invoiced' 
  | 'paid' 
  | 'cancelled';

export interface ISalesOrderLine {
  id: string;
  productId: string;
  productName: string;
  quantity: Decimal;
  unitPrice: Decimal;
  discountPercent: Decimal;
  lineTotal: Decimal;
  quantityShipped: Decimal;
  quantityInvoiced: Decimal;
}

export const SalesOrderLineSchema = z.object({
  productId: z.string().uuid(),
  productName: z.string().min(1).max(200),
  quantity: z.number().positive(),
  unitPrice: z.number().positive(),
  discountPercent: z.number().min(0).max(100).default(0)
});

export const SalesOrderSchema = z.object({
  companyId: z.string().uuid(),
  customerId: z.string().uuid(),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lines: z.array(SalesOrderLineSchema).min(1).max(500),
  currency: z.string().length(3).default('USD'),
  notes: z.string().max(2000).nullable().optional()
});

export type SalesOrderCreateInput = z.infer<typeof SalesOrderSchema>;

const STATUS_TRANSITIONS: Record<SalesOrderStatus, SalesOrderStatus[]> = {
  'draft': ['confirmed', 'cancelled'],
  'confirmed': ['shipped', 'cancelled'],
  'shipped': ['invoiced', 'cancelled'],
  'invoiced': ['paid', 'cancelled'],
  'paid': [],
  'cancelled': []
};

export class SalesOrder extends BaseEntity {
  public companyId: string;
  public customerId: string;
  public orderNumber: string;
  public orderDate: Date;
  public status: SalesOrderStatus;
  public lines: ISalesOrderLine[];
  public subtotal: Decimal;
  public taxAmount: Decimal;
  public discountAmount: Decimal;
  public totalAmount: Decimal;
  public paidAmount: Decimal;
  public balanceDue: Decimal;
  public currency: string;
  public notes: string | null;
  public confirmedAt: Date | null;
  public confirmedBy: string | null;
  public shippedAt: Date | null;
  public shippedBy: string | null;
  public invoicedAt: Date | null;
  public invoicedBy: string | null;
  public paidAt: Date | null;
  public paidBy: string | null;

  constructor(
    createdBy: string,
    data: SalesOrderCreateInput,
    orderNumber: string,
    id?: string
  ) {
    super(createdBy, id);
    this.companyId = data.companyId;
    this.customerId = data.customerId;
    this.orderNumber = orderNumber;
    this.orderDate = new Date(data.orderDate);
    this.status = 'draft';
    this.currency = data.currency;
    this.notes = data.notes || null;
    
    this.lines = data.lines.map((line, index) => {
      const quantity = new Decimal(line.quantity);
      const unitPrice = new Decimal(line.unitPrice);
      const discountPercent = new Decimal(line.discountPercent);
      const lineTotal = quantity
        .times(unitPrice)
        .times(new Decimal(1).minus(discountPercent.div(100)));
      
      return {
        id: `${this.id}-line-${index}`,
        productId: line.productId,
        productName: line.productName,
        quantity,
        unitPrice,
        discountPercent,
        lineTotal,
        quantityShipped: new Decimal(0),
        quantityInvoiced: new Decimal(0)
      };
    });
    
    this.subtotal = this.lines.reduce(
      (sum, line) => sum.plus(line.lineTotal), 
      new Decimal(0)
    );
    
    this.taxAmount = this.subtotal.times(0.08); // standard 8% tax
    this.discountAmount = new Decimal(0);
    this.totalAmount = this.subtotal.plus(this.taxAmount).minus(this.discountAmount);
    this.paidAmount = new Decimal(0);
    this.balanceDue = this.totalAmount;
    
    this.confirmedAt = null;
    this.confirmedBy = null;
    this.shippedAt = null;
    this.shippedBy = null;
    this.invoicedAt = null;
    this.invoicedBy = null;
    this.paidAt = null;
    this.paidBy = null;
  }
}