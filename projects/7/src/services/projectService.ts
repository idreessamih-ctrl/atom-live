/**
 * Project Service
 * @description Service layer for project-related API operations
 */

import { api } from './api';
import type { Project, CreateProjectPayload, UpdateProjectPayload, ProjectStats } from '../types/project';
import type { PaginatedResponse, QueryParams } from '../types/api';

export const projectService = {
  // Get paginated projects
  getProjects: async (
    page: number = 1,
    limit: number = 10
  ): Promise<PaginatedResponse<Project>> => {
    const params: QueryParams = { page, limit };
    return api.get<PaginatedResponse<Project>>('/projects', params);
  },

  // Get single project
  getProjectById: async (projectId: string): Promise<Project> => {
    return api.get<Project>(`/projects/${projectId}`);
  },

  // Create project
  createProject: async (payload: CreateProjectPayload): Promise<Project> => {
    return api.post<Project>('/projects', payload);
  },

  // Update project
  updateProject: async (
    projectId: string,
    payload: UpdateProjectPayload
  ): Promise<Project> => {
    return api.patch<Project>(`/projects/${projectId}`, payload);
  },

  // Delete project
  deleteProject: async (projectId: string): Promise<void> => {
    return api.delete<void>(`/projects/${projectId}`);
  },

  // Get project statistics
  getProjectStats: async (projectId: string): Promise<ProjectStats> => {
    return api.get<ProjectStats>(`/projects/${projectId}/stats`);
  },

  // Add member to project
  addMember: async (projectId: string, userId: string, role: string): Promise<void> => {
    return api.post<void>(`/projects/${projectId}/members`, { userId, role });
  },

  // Remove member from project
  removeMember: async (projectId: string, userId: string): Promise<void> => {
    return api.delete<void>(`/projects/${projectId}/members/${userId}`);
  }
};