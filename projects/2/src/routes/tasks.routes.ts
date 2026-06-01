import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { taskRepository } from "../domain/repositories/TaskRepository";
import { projectRepository } from "../domain/repositories/ProjectRepository";
import { AppError } from "../utils/AppError";
import { authenticate } from "../middleware/auth";

const router = Router();

const createTaskSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
  title: z.string().min(1, "Task title is required").max(255),
  description: z.string().default(""),
  status: z.enum(["todo", "in_progress", "review", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  assigneeId: z.string().uuid("Invalid assignee ID").optional(),
  dueDate: z.string().datetime("Invalid due date format").optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  status: z.enum(["todo", "in_progress", "review", "done"]).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  assigneeId: z.string().uuid("Invalid assignee ID").nullable().optional(),
  dueDate: z.string().datetime("Invalid due date format").nullable().optional(),
});

router.use(authenticate);

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tasks = await taskRepository.findByTenant(req.user!.tenantId);
    res.status(200).json({
      status: "success",
      data: {
        tasks: tasks.map((t) => t.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/my", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tasks = await taskRepository.findByAssignee(req.user!.userId);
    res.status(200).json({
      status: "success",
      data: {
        tasks: tasks.map((t) => t.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/project/:projectId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await projectRepository.findById(req.params.projectId);
    if (!project) {
      throw new AppError("Project not found", 404);
    }

    if (project.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    const tasks = await taskRepository.findByProject(req.params.projectId);
    res.status(200).json({
      status: "success",
      data: {
        tasks: tasks.map((t) => t.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const task = await taskRepository.findById(req.params.id);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    if (task.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this task", 403);
    }

    res.status(200).json({
      status: "success",
      data: {
        task: task.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = createTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({
        status: "error",
        message: "Validation failed",
        details: validationResult.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    const project = await projectRepository.findById(validationResult.data.projectId);
    if (!project) {
      throw new AppError("Project not found", 404);
    }

    if (project.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    const task = await taskRepository.create({
      ...validationResult.data,
      tenantId: req.user!.tenantId,
      createdBy: req.user!.userId,
    });

    res.status(201).json({
      status: "success",
      message: "Task created successfully",
      data: {
        task: task.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existingTask = await taskRepository.findById(req.params.id);
    if (!existingTask) {
      throw new AppError("Task not found", 404);
    }

    if (existingTask.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this task", 403);
    }

    const validationResult = updateTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({
        status: "error",
        message: "Validation failed",
        details: validationResult.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    const updatedTask = await taskRepository.update(req.params.id, validationResult.data);
    if (!updatedTask) {
      throw new AppError("Task not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: "Task updated successfully",
      data: {
        task: updatedTask.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existingTask = await taskRepository.findById(req.params.id);
    if (!existingTask) {
      throw new AppError("Task not found", 404);
    }

    if (existingTask.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this task", 403);
    }

    await taskRepository.delete(req.params.id);

    res.status(200).json({
      status: "success",
      message: "Task deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;