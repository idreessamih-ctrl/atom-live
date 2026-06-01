export interface TaskData {
  id: string;
  projectId: string;
  tenantId: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  status: "todo" | "in_progress" | "done" | "blocked";
  priority: "low" | "medium" | "high" | "urgent";
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export class Task {
  public id: string;
  public projectId: string;
  public tenantId: string;
  public title: string;
  public description: string | null;
  public assigneeId: string | null;
  public status: "todo" | "in_progress" | "done" | "blocked";
  public priority: "low" | "medium" | "high" | "urgent";
  public dueDate: string | null;
  public createdAt: string;
  public updatedAt: string;

  constructor(data: TaskData) {
    this.id = data.id;
    this.projectId = data.projectId;
    this.tenantId = data.tenantId;
    this.title = data.title;
    this.description = data.description;
    this.assigneeId = data.assigneeId;
    this.status = data.status;
    this.priority = data.priority;
    this.dueDate = data.dueDate;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      projectId: this.projectId,
      tenantId: this.tenantId,
      title: this.title,
      description: this.description,
      assigneeId: this.assigneeId,
      status: this.status,
      priority: this.priority,
      dueDate: this.dueDate,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}