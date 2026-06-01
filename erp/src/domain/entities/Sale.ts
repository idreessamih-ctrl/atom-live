import { z } from "zod";

export const SaleSchema = z.object({
  salesOrderId: z.string().uuid().optional(),
  companyId: z.string().uuid(),
  customerId: z.string().uuid(),
  orderNumber: z.string().min(1).max(50),
  orderDate: z.string(),
  expectedShipDate: z.string().nullable().optional(),
  actualShipDate: z.string().nullable().optional(),
  expectedDeliveryDate: z.string().nullable().optional(),
  actualDeliveryDate: z.string().nullable().optional(),
  status: z.enum(["draft", "confirmed", "shipped", "invoiced", "paid", "cancelled"]).default("draft"),
  subtotal: z.number().min(0).default(0),
  taxAmount: z.number().min(0).default(0),
  discountAmount: z.number().min(0).default(0),
  totalAmount: z.number().min(0).default(0),
  currency: z.string().default("USD"),
  paymentTerms: z.string().default("net_30"),
  paymentStatus: z.string().default("pending"),
  shippingMethod: z.string().nullable().optional(),
  shippingCost: z.number().min(0).default(0),
  notes: z.string().nullable().optional(),
  termsAndConditions: z.string().nullable().optional(),
  createdBy: z.string().uuid().nullable().optional(),
  approvedBy: z.string().uuid().nullable().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number(),
    unitPrice: z.number(),
    discountPercent: z.number().default(0),
    discountAmount: z.number().default(0),
    taxPercent: z.number().default(0),
    taxAmount: z.number().default(0),
    totalPrice: z.number(),
    notes: z.string().nullable().optional(),
  })).optional(),
});

export type SaleType = z.infer<typeof SaleSchema>;

export class Sale {
  public readonly salesOrderId?: string;
  public readonly companyId: string;
  public readonly customerId: string;
  public readonly orderNumber: string;
  public readonly orderDate: string;
  public readonly expectedShipDate: string | null;
  public readonly actualShipDate: string | null;
  public readonly expectedDeliveryDate: string | null;
  public readonly actualDeliveryDate: string | null;
  public readonly status: string;
  public readonly subtotal: number;
  public readonly taxAmount: number;
  public readonly discountAmount: number;
  public readonly totalAmount: number;
  public readonly currency: string;
  public readonly paymentTerms: string;
  public readonly paymentStatus: string;
  public readonly shippingMethod: string | null;
  public readonly shippingCost: number;
  public readonly notes: string | null;
  public readonly termsAndConditions: string | null;
  public readonly createdBy: string | null;
  public readonly approvedBy: string | null;
  public readonly createdAt: string;
  public readonly updatedAt: string;
  public readonly deletedAt: string | null;
  public readonly items?: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
    discountPercent: number;
    discountAmount: number;
    taxPercent: number;
    taxAmount: number;
    totalPrice: number;
    notes: string | null;
  }>;

  constructor(data: SaleType) {
    const validated = SaleSchema.parse(data);
    this.salesOrderId = validated.salesOrderId;
    this.companyId = validated.companyId;
    this.customerId = validated.customerId;
    this.orderNumber = validated.orderNumber;
    this.orderDate = validated.orderDate;
    this.expectedShipDate = validated.expectedShipDate ?? null;
    this.actualShipDate = validated.actualShipDate ?? null;
    this.expectedDeliveryDate = validated.expectedDeliveryDate ?? null;
    this.actualDeliveryDate = validated.actualDeliveryDate ?? null;
    this.status = validated.status;
    this.subtotal = validated.subtotal;
    this.taxAmount = validated.taxAmount;
    this.discountAmount = validated.discountAmount;
    this.totalAmount = validated.totalAmount;
    this.currency = validated.currency;
    this.paymentTerms = validated.paymentTerms;
    this.paymentStatus = validated.paymentStatus;
    this.shippingMethod = validated.shippingMethod ?? null;
    this.shippingCost = validated.shippingCost;
    this.notes = validated.notes ?? null;
    this.termsAndConditions = validated.termsAndConditions ?? null;
    this.createdBy = validated.createdBy ?? null;
    this.approvedBy = validated.approvedBy ?? null;
    this.createdAt = validated.createdAt ?? new Date().toISOString();
    this.updatedAt = validated.updatedAt ?? new Date().toISOString();
    this.deletedAt = validated.deletedAt ?? null;
    this.items = validated.items;
  }

  public toJSON(): Record<string, unknown> {
    return {
      salesOrderId: this.salesOrderId,
      companyId: this.companyId,
      customerId: this.customerId,
      orderNumber: this.orderNumber,
      orderDate: this.orderDate,
      expectedShipDate: this.expectedShipDate,
      actualShipDate: this.actualShipDate,
      expectedDeliveryDate: this.expectedDeliveryDate,
      actualDeliveryDate: this.actualDeliveryDate,
      status: this.status,
      subtotal: this.subtotal,
      taxAmount: this.taxAmount,
      discountAmount: this.discountAmount,
      totalAmount: this.totalAmount,
      currency: this.currency,
      paymentTerms: this.paymentTerms,
      paymentStatus: this.paymentStatus,
      shippingMethod: this.shippingMethod,
      shippingCost: this.shippingCost,
      notes: this.notes,
      termsAndConditions: this.termsAndConditions,
      createdBy: this.createdBy,
      approvedBy: this.approvedBy,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      items: this.items,
    };
  }
}