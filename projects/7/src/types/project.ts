/**
 * Project Domain Types
 * @description Strictly typed project entities matching the backend schema
 */

import type { User } from './user';
import type { Task } from './task';
import type { TaskStatus } from './task';

// Project status enum
export enum ProjectStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
  COMPLETED = 'completed'
}

// Project member role
export enum ProjectRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer'
}

// Project member entity
export interface ProjectMember {
  readonly id: string;
  readonly userId: string;
  readonly user: User;
  readonly role: ProjectRole;
  readonly joinedAt: string;
}

// Project entity
export interface Project {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly ownerId: string;
  readonly owner: User;
  readonly members: ProjectMember[];
  readonly taskCount: number;
  readonly completedTaskCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// Project creation payload
export interface CreateProjectPayload {
  readonly title: string;
  readonly description?: string;
}

// Project update payload
export interface UpdateProjectPayload {
  readonly title?: string;
  readonly description?: string;
  readonly status?: ProjectStatus;
}

// Project statistics
export interface ProjectStats {
  readonly totalTasks: number;
  readonly completedTasks: number;
  readonly inProgressTasks: number;
  readonly overdueTasks: number;
  readonly tasksByStatus: Record<TaskStatus, number>;
  readonly averageCompletionTime: number;
}