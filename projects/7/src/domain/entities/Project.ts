import { z } from 'zod';

export const ProjectSchema = z.object({
  projectId: z.string().uuid().optional(),
  ownerId: z.string().uuid('Owner ID must be a valid UUID'),
  title: z.string().min(1, 'Project title is required').max(200),
  description: z.string().nullable().optional(),
  status: z.enum(['active', 'archived', 'completed']).default('active'),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type ProjectType = z.infer<typeof ProjectSchema>;

export class Project {
  public projectId?: string;
  public ownerId: string;
  public title: string;
  public description: string | null;
  public status: 'active' | 'archived' | 'completed';
  public createdAt?: string;
  public updatedAt?: string;
  public deletedAt?: string | null;

  constructor(data: ProjectType) {
    const validated = ProjectSchema.parse(data);
    this.projectId = validated.projectId;
    this.ownerId = validated.ownerId;
    this.title = validated.title;
    this.description = validated.description ?? null;
    this.status = validated.status;
    this.createdAt = validated.createdAt;
    this.updatedAt = validated.updatedAt;
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      projectId: this.projectId,
      ownerId: this.ownerId,
      title: this.title,
      description: this.description,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}