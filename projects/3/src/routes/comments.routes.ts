```typescript
import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { commentRepository } from "../domain/repositories/CommentRepository";
import { taskRepository } from "../domain/repositories/TaskRepository";
import { AppError } from "../domain/entities/AppError";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

const createCommentSchema = z.object({
  taskId: z.string().uuid("Invalid task ID"),
  content: z.string().min(1, "Comment content is required").max(5000),
});

const updateCommentSchema = z.object({
  content: z.string().min(1).max(5000),
});

router.get("/task/:taskId", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const task = await taskRepository.findById(req.params.taskId);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    const project = await (await import("../domain/repositories/ProjectRepository")).projectRepository.findById(task.projectId);
    if (!project || project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    const comments = await commentRepository.findByTask(req.params.taskId);
    res.json({
      status: "success",
      data: comments.map((comment) => comment.toJSON()),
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

    const validationResult = createCommentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const task = await taskRepository.findById(validationResult.data.taskId);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    const project = await (await import("../domain/repositories/ProjectRepository")).projectRepository.findById(task.projectId);
    if (!project || project.tenantId !== req.tenantId) {
      throw new AppError("Access denied", 403);
    }

    const comment = await commentRepository.create({
      taskId: validationResult.data.taskId,
      tenantId: req.tenantId,
      authorId: req.userId,
      content: validationResult.data.content,
    });

    res.status(201).json({
      status: "success",
      data: comment.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.userId) {
      throw new AppError("Authentication required", 401);
    }

    const existingComment = await commentRepository.findById(req.params.id);
    if (!existingComment) {
      throw new AppError("Comment not found", 404);
    }

    if (existingComment.authorId !== req.userId) {
      throw new AppError("Access denied: you can only edit your own comments", 403);
    }

    const validationResult = updateCommentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const comment = await commentRepository.update(req.params.id, {
      content: validationResult.data.content,
    });

    if (!comment) {
      throw new AppError("Failed to update comment", 500);
    }

    res.json({
      status: "success",
      data: comment.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.userId) {
      throw new AppError("Authentication required", 401);
    }

    const existingComment = await commentRepository.findById(req.params.id);
    if (!existingComment) {
      throw new AppError("Comment not found", 404);
    }

    if (existingComment.authorId !== req.userId) {
      throw new AppError("Access denied: you can only delete your own comments", 403);
    }

    await commentRepository.delete(req.params.id);

    res.json({
      status: "success",
      message: "Comment deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
```