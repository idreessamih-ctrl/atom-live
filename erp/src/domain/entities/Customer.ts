import { z } from "zod";

export const CustomerSchema = z.object({
  customerId: z.string().uuid().optional(),
  companyId: z.string().uuid(),
  customerCode: z.string().min(1).max(50),
  customerType: z.enum(["individual", "company"]).default("individual"),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  companyName: z.string().nullable().optional(),
  email: z.string().email().max(255),
  phone: z.string().nullable().optional(),
  mobile: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  taxId: z.string().nullable().optional(),
  registrationNumber: z.string().nullable().optional(),
  billingAddressLine1: z.string().nullable().optional(),
  billingAddressLine2: z.string().nullable().optional(),
  billingCity: z.string().nullable().optional(),
  billingState: z.string().nullable().optional(),
  billingPostalCode: z.string().nullable().optional(),
  billingCountry: z.string().nullable().optional(),
  shippingAddressLine1: z.string().nullable().optional(),
  shippingAddressLine2: z.string().nullable().optional(),
  shippingCity: z.string().nullable().optional(),
  shippingState: z.string().nullable().optional(),
  shippingPostalCode: z.string().nullable().optional(),
  shippingCountry: z.string().nullable().optional(),
  creditLimit: z.number().min(0).default(0),
  paymentTerms: z.string().default("net_30"),
  currency: z.string().default("USD"),
  notes: z.string().nullable().optional(),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type CustomerType = z.infer<typeof CustomerSchema>;

export class Customer {
  public readonly customerId?: string;
  public readonly companyId: string;
  public readonly customerCode: string;
  public readonly customerType: string;
  public readonly firstName: string | null;
  public readonly lastName: string | null;
  public readonly companyName: string | null;
  public readonly email: string;
  public readonly phone: string | null;
  public readonly mobile: string | null;
  public readonly website: string | null;
  public readonly taxId: string | null;
  public readonly registrationNumber: string | null;
  public readonly billingAddressLine1: string | null;
  public readonly billingAddressLine2: string | null;
  public readonly billingCity: string | null;
  public readonly billingState: string | null;
  public readonly billingPostalCode: string | null;
  public readonly billingCountry: string | null;
  public readonly shippingAddressLine1: string | null;
  public readonly shippingAddressLine2: string | null;
  public readonly shippingCity: string | null;
  public readonly shippingState: string | null;
  public readonly shippingPostalCode: string | null;
  public readonly shippingCountry: string | null;
  public readonly creditLimit: number;
  public readonly paymentTerms: string;
  public readonly currency: string;
  public readonly notes: string | null;
  public readonly status: string;
  public readonly createdAt: string;
  public readonly updatedAt: string;
  public readonly deletedAt: string | null;

  constructor(data: CustomerType) {
    const validated = CustomerSchema.parse(data);
    this.customerId = validated.customerId;
    this.companyId = validated.companyId;
    this.customerCode = validated.customerCode;
    this.customerType = validated.customerType;
    this.firstName = validated.firstName ?? null;
    this.lastName = validated.lastName ?? null;
    this.companyName = validated.companyName ?? null;
    this.email = validated.email;
    this.phone = validated.phone ?? null;
    this.mobile = validated.mobile ?? null;
    this.website = validated.website ?? null;
    this.taxId = validated.taxId ?? null;
    this.registrationNumber = validated.registrationNumber ?? null;
    this.billingAddressLine1 = validated.billingAddressLine1 ?? null;
    this.billingAddressLine2 = validated.billingAddressLine2 ?? null;
    this.billingCity = validated.billingCity ?? null;
    this.billingState = validated.billingState ?? null;
    this.billingPostalCode = validated.billingPostalCode ?? null;
    this.billingCountry = validated.billingCountry ?? null;
    this.shippingAddressLine1 = validated.shippingAddressLine1 ?? null;
    this.shippingAddressLine2 = validated.shippingAddressLine2 ?? null;
    this.shippingCity = validated.shippingCity ?? null;
    this.shippingState = validated.shippingState ?? null;
    this.shippingPostalCode = validated.shippingPostalCode ?? null;
    this.shippingCountry = validated.shippingCountry ?? null;
    this.creditLimit = validated.creditLimit;
    this.paymentTerms = validated.paymentTerms;
    this.currency = validated.currency;
    this.notes = validated.notes ?? null;
    this.status = validated.status;
    this.createdAt = validated.createdAt ?? new Date().toISOString();
    this.updatedAt = validated.updatedAt ?? new Date().toISOString();
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      customerId: this.customerId,
      companyId: this.companyId,
      customerCode: this.customerCode,
      customerType: this.customerType,
      firstName: this.firstName,
      lastName: this.lastName,
      companyName: this.companyName,
      email: this.email,
      phone: this.phone,
      mobile: this.mobile,
      website: this.website,
      taxId: this.taxId,
      registrationNumber: this.registrationNumber,
      billingAddressLine1: this.billingAddressLine1,
      billingAddressLine2: this.billingAddressLine2,
      billingCity: this.billingCity,
      billingState: this.billingState,
      billingPostalCode: this.billingPostalCode,
      billingCountry: this.billingCountry,
      shippingAddressLine1: this.shippingAddressLine1,
      shippingAddressLine2: this.shippingAddressLine2,
      shippingCity: this.shippingCity,
      shippingState: this.shippingState,
      shippingPostalCode: this.shippingPostalCode,
      shippingCountry: this.shippingCountry,
      creditLimit: this.creditLimit,
      paymentTerms: this.paymentTerms,
      currency: this.currency,
      notes: this.notes,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}