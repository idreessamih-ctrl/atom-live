import { Router, Request, Response, NextFunction } from "express";
import { TaskRepository } from "../domain/repositories/TaskRepository";
import { ProjectRepository } from "../domain/repositories/ProjectRepository";
import { authenticateToken } from "../middleware/auth";
import { CreateTaskSchema, UpdateTaskSchema } from "../domain/entities/Task";

const router = Router();
const taskRepository = new TaskRepository();
const projectRepository = new ProjectRepository();

// GET /tasks/project/:projectId - Get all tasks for a project
router.get("/project/:projectId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied. You are not a member of this project" });
      return;
    }

    const result = await taskRepository.findByProjectId(projectId, page, limit);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /tasks/:taskId - Get a specific task
router.get("/:taskId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const userId = req.user!.userId;

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    // Get subtasks and dependencies
    const subtasks = await taskRepository.findSubtasks(taskId);
    const dependencies = await taskRepository.getDependencies(taskId);
    const dependentTasks = await taskRepository.getDependentTasks(taskId);

    res.json({
      task: task.toJSON(),
      subtasks: subtasks.map(t => t.toJSON()),
      dependencies: dependencies.map(t => t.toJSON()),
      dependentTasks: dependentTasks.map(t => t.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

// POST /tasks - Create a new task
router.post("/", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;

    const validationResult = CreateTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({
        error: "Validation failed",
        details: validationResult.error.issues.map(e => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(validationResult.data.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied. You are not a member of this project" });
      return;
    }

    const task = await taskRepository.create(validationResult.data);
    res.status(201).json(task.toJSON());
  } catch (error) {
    next(error);
  }
});

// PUT /tasks/:taskId - Update a task
router.put("/:taskId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const userId = req.user!.userId;

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    const validationResult = UpdateTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({
        error: "Validation failed",
        details: validationResult.error.issues.map(e => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
      return;
    }

    // Validate status transition if status is being updated
    if (validationResult.data.status && !task.canTransitionTo(validationResult.data.status)) {
      res.status(400).json({
        error: `Invalid status transition from ${task.status} to ${validationResult.data.status}`,
      });
      return;
    }

    const updatedTask = await taskRepository.update(taskId, validationResult.data);
    if (!updatedTask) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Update dependent tasks' status based on dependency resolution
    await taskRepository.updateTaskStatusBasedOnDependencies(taskId);

    res.json(updatedTask.toJSON());
  } catch (error) {
    next(error);
  }
});

// DELETE /tasks/:taskId - Soft delete a task
router.delete("/:taskId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const userId = req.user!.userId;

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    const deleted = await taskRepository.softDelete(taskId);
    if (!deleted) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    next(error);
  }
});

// POST /tasks/:taskId/dependencies - Add a dependency
router.post("/:taskId/dependencies", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const { dependsOnTaskId } = req.body;
    const userId = req.user!.userId;

    if (!dependsOnTaskId) {
      res.status(400).json({ error: "dependsOnTaskId is required" });
      return;
    }

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    // Verify the dependency task exists and is in the same project
    const dependencyTask = await taskRepository.findById(dependsOnTaskId);
    if (!dependencyTask) {
      res.status(404).json({ error: "Dependency task not found" });
      return;
    }

    if (dependencyTask.projectId !== task.projectId) {
      res.status(400).json({ error: "Dependency task must be in the same project" });
      return;
    }

    const added = await taskRepository.addDependency(taskId, dependsOnTaskId);
    if (!added) {
      res.status(400).json({ error: "Failed to add dependency" });
      return;
    }

    // Check if task should be blocked
    await taskRepository.updateTaskStatusBasedOnDependencies(taskId);

    res.json({ message: "Dependency added successfully" });
  } catch (error) {
    next(error);
  }
});

// DELETE /tasks/:taskId/dependencies/:dependsOnTaskId - Remove a dependency
router.delete("/:taskId/dependencies/:dependsOnTaskId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId, dependsOnTaskId } = req.params;
    const userId = req.user!.userId;

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    const removed = await taskRepository.removeDependency(taskId, dependsOnTaskId);
    if (!removed) {
      res.status(404).json({ error: "Dependency not found" });
      return;
    }

    // Update task status based on remaining dependencies
    await taskRepository.updateTaskStatusBasedOnDependencies(taskId);

    res.json({ message: "Dependency removed successfully" });
  } catch (error) {
    next(error);
  }
});

// GET /tasks/:taskId/dependencies - Get dependencies for a task
router.get("/:taskId/dependencies", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const userId = req.user!.userId;

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    const dependencies = await taskRepository.getDependencies(taskId);
    const dependentTasks = await taskRepository.getDependentTasks(taskId);

    res.json({
      dependencies: dependencies.map(t => t.toJSON()),
      dependentTasks: dependentTasks.map(t => t.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

// GET /tasks/:taskId/subtasks - Get subtasks
router.get("/:taskId/subtasks", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const userId = req.user!.userId;

    const task = await taskRepository.findById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Verify user has access to the project
    const isMember = await projectRepository.isMember(task.projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    const subtasks = await taskRepository.findSubtasks(taskId);
    res.json({ subtasks: subtasks.map(t => t.toJSON()) });
  } catch (error) {
    next(error);
  }
});

export default router;