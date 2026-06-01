import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { projectRepository } from "../domain/repositories/ProjectRepository";
import { AppError } from "../domain/entities/AppError";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(255),
  description: z.string().max(2000).nullable().optional(),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(["active", "archived", "completed"]).optional(),
});

router.get("/", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const projects = await projectRepository.findByTenant(req.tenantId);
    res.json({
      status: "success",
      data: projects.map((project) => project.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const project = await projectRepository.findById(req.params.id);
    if (!project) {
      throw new AppError("Project not found", 404);
    }

    if (project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    res.json({
      status: "success",
      data: project.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.tenantId || !req.userId) {
      throw new AppError("Authentication context required", 400);
    }

    const validationResult = createProjectSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const project = await projectRepository.create({
      tenantId: req.tenantId,
      name: validationResult.data.name,
      description: validationResult.data.description || null,
      ownerId: req.userId,
    });

    res.status(201).json({
      status: "success",
      data: project.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existingProject = await projectRepository.findById(req.params.id);
    if (!existingProject) {
      throw new AppError("Project not found", 404);
    }

    if (existingProject.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    const validationResult = updateProjectSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const project = await projectRepository.update(req.params.id, validationResult.data);
    if (!project) {
      throw new AppError("Failed to update project", 500);
    }

    res.json({
      status: "success",
      data: project.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existingProject = await projectRepository.findById(req.params.id);
    if (!existingProject) {
      throw new AppError("Project not found", 404);
    }

    if (existingProject.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    await projectRepository.delete(req.params.id);

    res.json({
      status: "success",
      message: "Project deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;