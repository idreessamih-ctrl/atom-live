/**
 * Projects Hook
 * @description Custom hook for project operations with caching
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useUIStore } from '../store/uiStore';
import { projectService } from '../services/projectService';
import type { Project, CreateProjectPayload, UpdateProjectPayload, ProjectStats } from '../types/project';

interface UseProjectsReturn {
  readonly projects: Project[];
  readonly selectedProject: Project | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly fetchProjects: () => Promise<void>;
  readonly selectProject: (project: Project | null) => void;
  readonly createProject: (payload: CreateProjectPayload) => Promise<void>;
  readonly updateProject: (id: string, payload: UpdateProjectPayload) => Promise<void>;
  readonly deleteProject: (id: string) => Promise<void>;
  readonly getProjectStats: (id: string) => Promise<ProjectStats>;
}

export function useProjects(): UseProjectsReturn {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { addToast } = useUIStore();
  const abortControllerRef = useRef<AbortController | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const fetchProjects = useCallback(async (): Promise<void> => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    setIsLoading(true);
    setError(null);

    try {
      const response = await projectService.getProjects();
      setProjects(response.data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch projects';
      setError(errorMessage);
      addToast({
        message: errorMessage,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  const selectProject = useCallback((project: Project | null): void => {
    setSelectedProject(project);
  }, []);

  const createProject = useCallback(
    async (payload: CreateProjectPayload): Promise<void> => {
      setIsLoading(true);
      setError(null);

      try {
        const createdProject = await projectService.createProject(payload);
        setProjects((prev) => [...prev, createdProject]);
        addToast({
          message: 'Project created successfully',
          type: 'success'
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to create project';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [addToast]
  );

  const updateProject = useCallback(
    async (id: string, payload: UpdateProjectPayload): Promise<void> => {
      setIsLoading(true);
      setError(null);

      try {
        const updatedProject = await projectService.updateProject(id, payload);
        setProjects((prev) =>
          prev.map((project) => (project.id === id ? updatedProject : project))
        );

        if (selectedProject?.id === id) {
          setSelectedProject(updatedProject);
        }

        addToast({
          message: 'Project updated successfully',
          type: 'success'
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to update project';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [selectedProject, addToast]
  );

  const deleteProject = useCallback(
    async (id: string): Promise<void> => {
      setIsLoading(true);
      setError(null);

      try {
        await projectService.deleteProject(id);
        setProjects((prev) => prev.filter((project) => project.id !== id));

        if (selectedProject?.id === id) {
          setSelectedProject(null);
        }

        addToast({
          message: 'Project deleted successfully',
          type: 'success'
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to delete project';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [selectedProject, addToast]
  );

  const getProjectStats = useCallback(
    async (id: string): Promise<ProjectStats> => {
      try {
        return await projectService.getProjectStats(id);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to fetch project stats';
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      }
    },
    [addToast]
  );

  return {
    projects,
    selectedProject,
    isLoading,
    error,
    fetchProjects,
    selectProject,
    createProject,
    updateProject,
    deleteProject,
    getProjectStats
  };
}