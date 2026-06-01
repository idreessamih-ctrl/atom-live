import pool from "../../config/database";
import { Task, CreateTaskSchema, UpdateTaskSchema, TaskStatusType, TaskPriorityType } from "../entities/Task";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

export class TaskRepository {
  public async create(data: z.infer<typeof CreateTaskSchema>): Promise<Task> {
    const validationResult = CreateTaskSchema.safeParse(data);
    if (!validationResult.success) {
      throw new AppError(400, `Validation error: ${validationResult.error.issues.map(e => e.message).join(", ")}`);
    }

    const taskId = uuidv4();
    const { projectId, parentTaskId, assigneeId, title, description, priority, dueDate } = validationResult.data;

    // Get the next position for tasks in this project
    const positionResult = await pool.query(
      `SELECT COALESCE(MAX(position), -1) + 1 as next_position FROM tasks WHERE project_id = $1 AND deleted_at IS NULL`,
      [projectId]
    );
    const position = positionResult.rows[0]?.next_position || 0;

    const result = await pool.query(
      `INSERT INTO tasks (task_id, project_id, parent_task_id, assignee_id, title, description, status, priority, due_date, position, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
       RETURNING *`,
      [
        taskId,
        projectId,
        parentTaskId || null,
        assigneeId || null,
        title,
        description || null,
        "todo",
        priority || "medium",
        dueDate || null,
        position,
      ]
    );

    return new Task({
      taskId: result.rows[0].task_id,
      projectId: result.rows[0].project_id,
      parentTaskId: result.rows[0].parent_task_id,
      assigneeId: result.rows[0].assignee_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      status: result.rows[0].status as TaskStatusType,
      priority: result.rows[0].priority as TaskPriorityType,
      dueDate: result.rows[0].due_date,
      position: result.rows[0].position,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findById(taskId: string): Promise<Task | null> {
    const result = await pool.query(
      `SELECT * FROM tasks WHERE task_id = $1 AND deleted_at IS NULL`,
      [taskId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Task({
      taskId: result.rows[0].task_id,
      projectId: result.rows[0].project_id,
      parentTaskId: result.rows[0].parent_task_id,
      assigneeId: result.rows[0].assignee_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      status: result.rows[0].status as TaskStatusType,
      priority: result.rows[0].priority as TaskPriorityType,
      dueDate: result.rows[0].due_date,
      position: result.rows[0].position,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async findByProjectId(
    projectId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ tasks: Task[]; total: number }> {
    const offset = (page - 1) * limit;

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL`,
      [projectId]
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await pool.query(
      `SELECT * FROM tasks WHERE project_id = $1 AND deleted_at IS NULL ORDER BY position ASC, created_at DESC LIMIT $2 OFFSET $3`,
      [projectId, limit, offset]
    );

    const tasks = result.rows.map(
      (row: Record<string, unknown>) =>
        new Task({
          taskId: row.task_id as string,
          projectId: row.project_id as string,
          parentTaskId: row.parent_task_id as string | null,
          assigneeId: row.assignee_id as string | null,
          title: row.title as string,
          description: row.description as string | null,
          status: row.status as TaskStatusType,
          priority: row.priority as TaskPriorityType,
          dueDate: row.due_date as Date | null,
          position: row.position as number,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );

    return { tasks, total };
  }

  public async findSubtasks(parentTaskId: string): Promise<Task[]> {
    const result = await pool.query(
      `SELECT * FROM tasks WHERE parent_task_id = $1 AND deleted_at IS NULL ORDER BY position ASC`,
      [parentTaskId]
    );

    return result.rows.map(
      (row: Record<string, unknown>) =>
        new Task({
          taskId: row.task_id as string,
          projectId: row.project_id as string,
          parentTaskId: row.parent_task_id as string | null,
          assigneeId: row.assignee_id as string | null,
          title: row.title as string,
          description: row.description as string | null,
          status: row.status as TaskStatusType,
          priority: row.priority as TaskPriorityType,
          dueDate: row.due_date as Date | null,
          position: row.position as number,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );
  }

  public async update(taskId: string, data: z.infer<typeof UpdateTaskSchema>): Promise<Task | null> {
    const existingTask = await this.findById(taskId);
    if (!existingTask) {
      return null;
    }

    const validationResult = UpdateTaskSchema.safeParse(data);
    if (!validationResult.success) {
      throw new AppError(400, `Validation error: ${validationResult.error.issues.map(e => e.message).join(", ")}`);
    }

    const updateFields: string[] = [];
    const updateValues: unknown[] = [];
    let paramIndex = 1;

    if (validationResult.data.title !== undefined) {
      updateFields.push(`title = $${paramIndex++}`);
      updateValues.push(validationResult.data.title);
    }
    if (validationResult.data.description !== undefined) {
      updateFields.push(`description = $${paramIndex++}`);
      updateValues.push(validationResult.data.description);
    }
    if (validationResult.data.status !== undefined) {
      updateFields.push(`status = $${paramIndex++}`);
      updateValues.push(validationResult.data.status);
    }
    if (validationResult.data.priority !== undefined) {
      updateFields.push(`priority = $${paramIndex++}`);
      updateValues.push(validationResult.data.priority);
    }
    if (validationResult.data.assigneeId !== undefined) {
      updateFields.push(`assignee_id = $${paramIndex++}`);
      updateValues.push(validationResult.data.assigneeId);
    }
    if (validationResult.data.dueDate !== undefined) {
      updateFields.push(`due_date = $${paramIndex++}`);
      updateValues.push(validationResult.data.dueDate);
    }
    if (validationResult.data.position !== undefined) {
      updateFields.push(`position = $${paramIndex++}`);
      updateValues.push(validationResult.data.position);
    }

    if (updateFields.length === 0) {
      return existingTask;
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(taskId);

    const result = await pool.query(
      `UPDATE tasks SET ${updateFields.join(", ")} WHERE task_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      updateValues
    );

    if (result.rows.length === 0) {
      return null;
    }

    return new Task({
      taskId: result.rows[0].task_id,
      projectId: result.rows[0].project_id,
      parentTaskId: result.rows[0].parent_task_id,
      assigneeId: result.rows[0].assignee_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      status: result.rows[0].status as TaskStatusType,
      priority: result.rows[0].priority as TaskPriorityType,
      dueDate: result.rows[0].due_date,
      position: result.rows[0].position,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    });
  }

  public async softDelete(taskId: string): Promise<boolean> {
    const result = await pool.query(
      `UPDATE tasks SET deleted_at = NOW(), updated_at = NOW() WHERE task_id = $1 AND deleted_at IS NULL RETURNING *`,
      [taskId]
    );
    return result.rows.length > 0;
  }

  public async addDependency(taskId: string, dependsOnTaskId: string): Promise<boolean> {
    // Check for circular dependencies
    const circularCheck = await pool.query(
      `WITH RECURSIVE dep_chain AS (
         SELECT task_id, depends_on_task_id FROM task_dependencies WHERE task_id = $1
         UNION ALL
         SELECT td.task_id, td.depends_on_task_id FROM task_dependencies td
         INNER JOIN dep_chain dc ON td.task_id = dc.depends_on_task_id
       )
       SELECT 1 FROM dep_chain WHERE depends_on_task_id = $2`,
      [dependsOnTaskId, taskId]
    );

    if (circularCheck.rows.length > 0) {
      throw new AppError(400, "Circular dependency detected");
    }

    try {
      await pool.query(
        `INSERT INTO task_dependencies (dependency_id, task_id, depends_on_task_id, created_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (task_id, depends_on_task_id) DO NOTHING`,
        [uuidv4(), taskId, dependsOnTaskId]
      );
      return true;
    } catch (error) {
      console.error("Error adding task dependency:", error);
      return false;
    }
  }

  public async removeDependency(taskId: string, dependsOnTaskId: string): Promise<boolean> {
    const result = await pool.query(
      `DELETE FROM task_dependencies WHERE task_id = $1 AND depends_on_task_id = $2 RETURNING *`,
      [taskId, dependsOnTaskId]
    );
    return result.rows.length > 0;
  }

  public async getDependencies(taskId: string): Promise<Task[]> {
    const result = await pool.query(
      `SELECT t.* FROM tasks t
       INNER JOIN task_dependencies td ON t.task_id = td.depends_on_task_id
       WHERE td.task_id = $1 AND t.deleted_at IS NULL`,
      [taskId]
    );

    return result.rows.map(
      (row: Record<string, unknown>) =>
        new Task({
          taskId: row.task_id as string,
          projectId: row.project_id as string,
          parentTaskId: row.parent_task_id as string | null,
          assigneeId: row.assignee_id as string | null,
          title: row.title as string,
          description: row.description as string | null,
          status: row.status as TaskStatusType,
          priority: row.priority as TaskPriorityType,
          dueDate: row.due_date as Date | null,
          position: row.position as number,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );
  }

  public async getDependentTasks(taskId: string): Promise<Task[]> {
    const result = await pool.query(
      `SELECT t.* FROM tasks t
       INNER JOIN task_dependencies td ON t.task_id = td.task_id
       WHERE td.depends_on_task_id = $1 AND t.deleted_at IS NULL`,
      [taskId]
    );

    return result.rows.map(
      (row: Record<string, unknown>) =>
        new Task({
          taskId: row.task_id as string,
          projectId: row.project_id as string,
          parentTaskId: row.parent_task_id as string | null,
          assigneeId: row.assignee_id as string | null,
          title: row.title as string,
          description: row.description as string | null,
          status: row.status as TaskStatusType,
          priority: row.priority as TaskPriorityType,
          dueDate: row.due_date as Date | null,
          position: row.position as number,
          createdAt: row.created_at as Date,
          updatedAt: row.updated_at as Date,
        })
    );
  }

  public async updateTaskStatusBasedOnDependencies(taskId: string): Promise<Task | null> {
    const task = await this.findById(taskId);
    if (!task) {
      return null;
    }

    const dependencies = await this.getDependencies(taskId);
    const allDependenciesComplete = dependencies.length > 0 && dependencies.every(dep => dep.isComplete());

    if (allDependenciesComplete && task.isBlocked()) {
      return this.update(taskId, { status: "todo" });
    } else if (!allDependenciesComplete && !task.isBlocked() && !task.isComplete()) {
      return this.update(taskId, { status: "blocked" });
    }

    return task;
  }
}

class AppError extends Error {
  public statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
  }
}

export default new TaskRepository();