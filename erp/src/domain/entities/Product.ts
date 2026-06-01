import { z } from "zod";

export const ProductSchema = z.object({
  productId: z.string().uuid().optional(),
  companyId: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional(),
  productCode: z.string().min(1).max(100),
  productName: z.string().min(1).max(255),
  productDescription: z.string().nullable().optional(),
  unitOfMeasure: z.string().default("each"),
  purchasePrice: z.number().min(0).default(0),
  sellingPrice: z.number().min(0).default(0),
  costPrice: z.number().min(0).default(0),
  reorderPoint: z.number().int().min(0).default(0),
  reorderQuantity: z.number().int().min(0).default(0),
  barcode: z.string().nullable().optional(),
  sku: z.string().nullable().optional(),
  weight: z.number().nullable().optional(),
  weightUnit: z.string().nullable().optional(),
  dimensions: z.string().nullable().optional(),
  isTaxable: z.boolean().default(true),
  taxRate: z.number().min(0).default(0),
  isActive: z.boolean().default(true),
  imageUrl: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type ProductType = z.infer<typeof ProductSchema>;

export class Product {
  public readonly productId?: string;
  public readonly companyId: string;
  public readonly categoryId: string | null;
  public readonly productCode: string;
  public readonly productName: string;
  public readonly productDescription: string | null;
  public readonly unitOfMeasure: string;
  public readonly purchasePrice: number;
  public readonly sellingPrice: number;
  public readonly costPrice: number;
  public readonly reorderPoint: number;
  public readonly reorderQuantity: number;
  public readonly barcode: string | null;
  public readonly sku: string | null;
  public readonly weight: number | null;
  public readonly weightUnit: string | null;
  public readonly dimensions: string | null;
  public readonly isTaxable: boolean;
  public readonly taxRate: number;
  public readonly isActive: boolean;
  public readonly imageUrl: string | null;
  public readonly notes: string | null;
  public readonly createdAt: string;
  public readonly updatedAt: string;
  public readonly deletedAt: string | null;

  constructor(data: ProductType) {
    const validated = ProductSchema.parse(data);
    this.productId = validated.productId;
    this.companyId = validated.companyId;
    this.categoryId = validated.categoryId ?? null;
    this.productCode = validated.productCode;
    this.productName = validated.productName;
    this.productDescription = validated.productDescription ?? null;
    this.unitOfMeasure = validated.unitOfMeasure;
    this.purchasePrice = validated.purchasePrice;
    this.sellingPrice = validated.sellingPrice;
    this.costPrice = validated.costPrice;
    this.reorderPoint = validated.reorderPoint;
    this.reorderQuantity = validated.reorderQuantity;
    this.barcode = validated.barcode ?? null;
    this.sku = validated.sku ?? null;
    this.weight = validated.weight ?? null;
    this.weightUnit = validated.weightUnit ?? null;
    this.dimensions = validated.dimensions ?? null;
    this.isTaxable = validated.isTaxable;
    this.taxRate = validated.taxRate;
    this.isActive = validated.isActive;
    this.imageUrl = validated.imageUrl ?? null;
    this.notes = validated.notes ?? null;
    this.createdAt = validated.createdAt ?? new Date().toISOString();
    this.updatedAt = validated.updatedAt ?? new Date().toISOString();
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      productId: this.productId,
      companyId: this.companyId,
      categoryId: this.categoryId,
      productCode: this.productCode,
      productName: this.productName,
      productDescription: this.productDescription,
      unitOfMeasure: this.unitOfMeasure,
      purchasePrice: this.purchasePrice,
      sellingPrice: this.sellingPrice,
      costPrice: this.costPrice,
      reorderPoint: this.reorderPoint,
      reorderQuantity: this.reorderQuantity,
      barcode: this.barcode,
      sku: this.sku,
      weight: this.weight,
      weightUnit: this.weightUnit,
      dimensions: this.dimensions,
      isTaxable: this.isTaxable,
      taxRate: this.taxRate,
      isActive: this.isActive,
      imageUrl: this.imageUrl,
      notes: this.notes,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}