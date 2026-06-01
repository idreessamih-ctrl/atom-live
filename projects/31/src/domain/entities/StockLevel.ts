export interface StockLevelData {
  id: string;
  warehouseId: string;
  productId: string;
  quantity: number;
  createdAt: string;
  updatedAt: string;
}

export class StockLevel {
  public readonly id: string;
  public readonly warehouseId: string;
  public readonly productId: string;
  public readonly quantity: number;
  public readonly createdAt: string;
  public readonly updatedAt: string;

  constructor(data: StockLevelData) {
    this.id = data.id;
    this.warehouseId = data.warehouseId;
    this.productId = data.productId;
    this.quantity = data.quantity;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  static create(data: Omit<StockLevelData, "createdAt" | "updatedAt">): StockLevel {
    const now = new Date().toISOString();
    return new StockLevel({
      ...data,
      createdAt: now,
      updatedAt: now,
    });
  }

  toJSON(): StockLevelData {
    return {
      id: this.id,
      warehouseId: this.warehouseId,
      productId: this.productId,
      quantity: this.quantity,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}