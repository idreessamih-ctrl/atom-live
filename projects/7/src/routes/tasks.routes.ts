import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { TaskRepository } from '../domain/repositories/TaskRepository';
import { Task } from '../domain/entities/Task';
import { Comment } from '../domain/entities/Comment';
import { authenticate, AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();
const taskRepository = new TaskRepository();

const createTaskSchema = z.object({
  projectId: z.string().uuid('Project ID must be a valid UUID'),
  assigneeId: z.string().uuid().nullable().optional(),
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().nullable().optional(),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']).optional().default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional().default('medium'),
  dueDate: z.string().datetime().nullable().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200).optional(),
  description: z.string().nullable().optional(),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
});

const createCommentSchema = z.object({
  content: z.string().min(1, 'Comment content is required').max(5000),
});

// GET /api/tasks - Get all tasks (optionally filtered by projectId or assigneeId)
router.get('/', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId, assigneeId } = req.query;

    let tasks: Task[];

    if (projectId && typeof projectId === 'string') {
      tasks = await taskRepository.findByProjectId(projectId);
    } else if (assigneeId && typeof assigneeId === 'string') {
      tasks = await taskRepository.findByAssigneeId(assigneeId);
    } else {
      throw new AppError(400, 'Please provide either projectId or assigneeId query parameter');
    }

    res.status(200).json({
      status: 'success',
      data: tasks.map((task) => task.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/tasks/:taskId - Get task by ID
router.get('/:taskId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const task = await taskRepository.findById(taskId);

    if (!task) {
      throw new AppError(404, 'Task not found');
    }

    const comments = await taskRepository.getCommentsByTaskId(taskId);

    res.status(200).json({
      status: 'success',
      data: {
        ...task.toJSON(),
        comments: comments.map((comment) => comment.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/tasks - Create a new task
router.post('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const validationResult = createTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const { projectId, assigneeId, title, description, status, priority, dueDate } = validationResult.data;

    const task = new Task({
      projectId,
      assigneeId: assigneeId ?? null,
      title,
      description: description ?? null,
      status,
      priority,
      dueDate: dueDate ?? null,
    });

    const createdTask = await taskRepository.create(task);

    res.status(201).json({
      status: 'success',
      data: createdTask.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/tasks/:taskId - Update a task
router.put('/:taskId', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;

    const validationResult = updateTaskSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const existingTask = await taskRepository.findById(taskId);
    if (!existingTask) {
      throw new AppError(404, 'Task not found');
    }

    const updatedTask = await taskRepository.update(taskId, validationResult.data);

    res.status(200).json({
      status: 'success',
      data: updatedTask.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/tasks/:taskId - Soft delete a task
router.delete('/:taskId', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;

    const existingTask = await taskRepository.findById(taskId);
    if (!existingTask) {
      throw new AppError(404, 'Task not found');
    }

    await taskRepository.softDelete(taskId);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// POST /api/tasks/:taskId/comments - Add a comment to a task
router.post('/:taskId/comments', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;

    const validationResult = createCommentSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const existingTask = await taskRepository.findById(taskId);
    if (!existingTask) {
      throw new AppError(404, 'Task not found');
    }

    const { content } = validationResult.data;

    const comment = new Comment({
      taskId,
      authorId: req.userId as string,
      content,
    });

    const createdComment = await taskRepository.addComment(comment);

    res.status(201).json({
      status: 'success',
      data: createdComment.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/tasks/:taskId/comments - Get all comments for a task
router.get('/:taskId/comments', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;

    const existingTask = await taskRepository.findById(taskId);
    if (!existingTask) {
      throw new AppError(404, 'Task not found');
    }

    const comments = await taskRepository.getCommentsByTaskId(taskId);

    res.status(200).json({
      status: 'success',
      data: comments.map((comment) => comment.toJSON()),
    });
  } catch (error) {
    next(error);
  }
});

export default router;