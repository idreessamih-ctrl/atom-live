import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ProjectRepository } from '../domain/repositories/ProjectRepository';
import { Project } from '../domain/entities/Project';
import { authenticate, AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();
const projectRepository = new ProjectRepository();

const createProjectSchema = z.object({
  title: z.string().min(1, 'Project title is required').max(200),
  description: z.string().nullable().optional(),
  status: z.enum(['active', 'archived', 'completed']).optional().default('active'),
});

const updateProjectSchema = z.object({
  title: z.string().min(1, 'Project title is required').max(200).optional(),
  description: z.string().nullable().optional(),
  status: z.enum(['active', 'archived', 'completed']).optional(),
});

// GET /api/projects - Get all projects
router.get('/', authenticate, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await projectRepository.findAll();
    res.status(200).json({
      status: 'success',
      data: projects.map((project) => project.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/projects/:projectId - Get project by ID
router.get('/:projectId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;
    const project = await projectRepository.findById(projectId);

    if (!project) {
      throw new AppError(404, 'Project not found');
    }

    res.status(200).json({
      status: 'success',
      data: project.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/projects - Create a new project
router.post('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const validationResult = createProjectSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const { title, description, status } = validationResult.data;

    const project = new Project({
      ownerId: req.userId as string,
      title,
      description: description ?? null,
      status,
    });

    const createdProject = await projectRepository.create(project);

    res.status(201).json({
      status: 'success',
      data: createdProject.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/projects/:projectId - Update a project
router.put('/:projectId', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;

    const validationResult = updateProjectSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const existingProject = await projectRepository.findById(projectId);
    if (!existingProject) {
      throw new AppError(404, 'Project not found');
    }

    if (existingProject.ownerId !== req.userId) {
      throw new AppError(403, 'You do not have permission to update this project');
    }

    const updatedProject = await projectRepository.update(projectId, validationResult.data);

    res.status(200).json({
      status: 'success',
      data: updatedProject.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/projects/:projectId - Soft delete a project
router.delete('/:projectId', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;

    const existingProject = await projectRepository.findById(projectId);
    if (!existingProject) {
      throw new AppError(404, 'Project not found');
    }

    if (existingProject.ownerId !== req.userId) {
      throw new AppError(403, 'You do not have permission to delete this project');
    }

    await projectRepository.softDelete(projectId);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;