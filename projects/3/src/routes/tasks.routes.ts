import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { taskRepository } from "../domain/repositories/TaskRepository";
import { projectRepository } from "../domain/repositories/ProjectRepository";
import { AppError } from "../domain/entities/AppError";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

const createTaskSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
  title: z.string().min(1, "Task title is required").max(500),
  description: z.string().max(5000).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  dueDate: z.string().nullable().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  status: z.enum(["todo", "in_progress", "done", "blocked"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  dueDate: z.string().nullable().optional(),
});

router.get("/project/:projectId", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const project = await projectRepository.findById(req.params.projectId);
    if (!project) {
      throw new AppError("Project not found", 404);
    }

    if (project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    const tasks = await taskRepository.findByProject(req.params.projectId);
    res.json({
      status: "success",
      data: tasks.map((task) => task.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const task = await taskRepository.findById(req.params.id);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    const project = await projectRepository.findById(task.projectId);
    if (!project || project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    res.json({
      status: "success",
      data: task.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const validationResult = createTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const project = await projectRepository.findById(validationResult.data.projectId);
    if (!project) {
      throw new AppError("Project not found", 404);
    }

    if (project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    const task = await taskRepository.create({
      projectId: validationResult.data.projectId,
      tenantId: req.tenantId,
      title: validationResult.data.title,
      description: validationResult.data.description || null,
      assigneeId: validationResult.data.assigneeId || null,
      priority: validationResult.data.priority,
      dueDate: validationResult.data.dueDate || null,
    });

    res.status(201).json({
      status: "success",
      data: task.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existingTask = await taskRepository.findById(req.params.id);
    if (!existingTask) {
      throw new AppError("Task not found", 404);
    }

    const project = await projectRepository.findById(existingTask.projectId);
    if (!project || project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    const validationResult = updateTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const task = await taskRepository.update(req.params.id, validationResult.data);
    if (!task) {
      throw new AppError("Failed to update task", 500);
    }

    res.json({
      status: "success",
      data: task.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existingTask = await taskRepository.findById(req.params.id);
    if (!existingTask) {
      throw new AppError("Task not found", 404);
    }

    const project = await projectRepository.findById(existingTask.projectId);
    if (!project || project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    await taskRepository.delete(req.params.id);

    res.json({
      status: "success",
      message: "Task deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;