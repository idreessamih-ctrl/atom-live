export interface WarehouseData {
  id: string;
  name: string;
  location: string;
  capacity: number;
  createdAt: string;
  updatedAt: string;
}

export class Warehouse {
  public readonly id: string;
  public readonly name: string;
  public readonly location: string;
  public readonly capacity: number;
  public readonly createdAt: string;
  public readonly updatedAt: string;

  constructor(data: WarehouseData) {
    this.id = data.id;
    this.name = data.name;
    this.location = data.location;
    this.capacity = data.capacity;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  static create(data: Omit<WarehouseData, "createdAt" | "updatedAt">): Warehouse {
    const now = new Date().toISOString();
    return new Warehouse({
      ...data,
      createdAt: now,
      updatedAt: now,
    });
  }

  toJSON(): WarehouseData {
    return {
      id: this.id,
      name: this.name,
      location: this.location,
      capacity: this.capacity,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}