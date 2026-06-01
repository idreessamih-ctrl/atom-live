export interface ProjectData {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  ownerId: string;
  status: "active" | "archived" | "completed";
  createdAt: string;
  updatedAt: string;
}

export class Project {
  public id: string;
  public tenantId: string;
  public name: string;
  public description: string | null;
  public ownerId: string;
  public status: "active" | "archived" | "completed";
  public createdAt: string;
  public updatedAt: string;

  constructor(data: ProjectData) {
    this.id = data.id;
    this.tenantId = data.tenantId;
    this.name = data.name;
    this.description = data.description;
    this.ownerId = data.ownerId;
    this.status = data.status;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      tenantId: this.tenantId,
      name: this.name,
      description: this.description,
      ownerId: this.ownerId,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}