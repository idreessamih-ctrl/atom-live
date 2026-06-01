export interface ProductData {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  unitOfMeasure: string;
  unitPrice: number;
  reorderPoint: number;
  createdAt: string;
  updatedAt: string;
}

export class Product {
  public readonly id: string;
  public readonly sku: string;
  public readonly name: string;
  public readonly description: string | null;
  public readonly unitOfMeasure: string;
  public readonly unitPrice: number;
  public readonly reorderPoint: number;
  public readonly createdAt: string;
  public readonly updatedAt: string;

  constructor(data: ProductData) {
    this.id = data.id;
    this.sku = data.sku;
    this.name = data.name;
    this.description = data.description;
    this.unitOfMeasure = data.unitOfMeasure || "unit";
    this.unitPrice = data.unitPrice;
    this.reorderPoint = data.reorderPoint;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  static create(data: Omit<ProductData, "createdAt" | "updatedAt">): Product {
    const now = new Date().toISOString();
    return new Product({
      ...data,
      unitOfMeasure: data.unitOfMeasure || "unit",
      createdAt: now,
      updatedAt: now,
    });
  }

  toJSON(): ProductData {
    return {
      id: this.id,
      sku: this.sku,
      name: this.name,
      description: this.description,
      unitOfMeasure: this.unitOfMeasure,
      unitPrice: this.unitPrice,
      reorderPoint: this.reorderPoint,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}