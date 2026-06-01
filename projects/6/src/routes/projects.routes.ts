import { Router, Request, Response, NextFunction } from "express";
import { ProjectRepository } from "../domain/repositories/ProjectRepository";
import { UserRepository } from "../domain/repositories/UserRepository";
import { authenticateToken, requireRole } from "../middleware/auth";
import { CreateProjectSchema, UpdateProjectSchema } from "../domain/entities/Project";

const router = Router();
const projectRepository = new ProjectRepository();
const userRepository = new UserRepository();

// GET /projects - List all projects for the authenticated user
router.get("/", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const result = await projectRepository.findAll(userId, page, limit);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /projects/:projectId - Get project details
router.get("/:projectId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.userId;

    // Check if user is a member of the project
    const isMember = await projectRepository.isMember(projectId, userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied. You are not a member of this project" });
      return;
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Get project members
    const members = await userRepository.getProjectMembers(projectId);
    const taskCount = await projectRepository.getProjectTaskCount(projectId);

    res.json({
      project: project.toJSON(),
      members: members.map(m => m.toJSON()),
      taskCount,
    });
  } catch (error) {
    next(error);
  }
});

// POST /projects - Create a new project
router.post("/", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;

    const validationResult = CreateProjectSchema.safeParse(req.body);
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

    const project = await projectRepository.create(validationResult.data, userId);
    res.status(201).json(project.toJSON());
  } catch (error) {
    next(error);
  }
});

// PUT /projects/:projectId - Update a project
router.put("/:projectId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.userId;

    // Check if user has permission to update
    const project = await projectRepository.findById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Only owner or admin can update
    if (project.ownerId !== userId && req.user!.role !== "admin") {
      res.status(403).json({ error: "Only project owner or admin can update the project" });
      return;
    }

    const validationResult = UpdateProjectSchema.safeParse(req.body);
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

    const updatedProject = await projectRepository.update(projectId, validationResult.data);
    if (!updatedProject) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    res.json(updatedProject.toJSON());
  } catch (error) {
    next(error);
  }
});

// DELETE /projects/:projectId - Soft delete a project
router.delete("/:projectId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.userId;

    const project = await projectRepository.findById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Only owner or admin can delete
    if (project.ownerId !== userId && req.user!.role !== "admin") {
      res.status(403).json({ error: "Only project owner or admin can delete the project" });
      return;
    }

    const deleted = await projectRepository.softDelete(projectId);
    if (!deleted) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    res.json({ message: "Project deleted successfully" });
  } catch (error) {
    next(error);
  }
});

// POST /projects/:projectId/members - Add member to project
router.post("/:projectId/members", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId } = req.params;
    const { userId: memberId, role } = req.body;

    if (!memberId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Check if requesting user is owner or admin
    if (project.ownerId !== req.user!.userId && req.user!.role !== "admin") {
      res.status(403).json({ error: "Only project owner or admin can add members" });
      return;
    }

    const added = await projectRepository.addMember(projectId, memberId, role || "member");
    if (!added) {
      res.status(400).json({ error: "Failed to add member to project" });
      return;
    }

    res.json({ message: "Member added successfully" });
  } catch (error) {
    next(error);
  }
});

// DELETE /projects/:projectId/members/:userId - Remove member from project
router.delete("/:projectId/members/:memberId", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId, memberId } = req.params;

    const project = await projectRepository.findById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Check if requesting user is owner or admin
    if (project.ownerId !== req.user!.userId && req.user!.role !== "admin") {
      res.status(403).json({ error: "Only project owner or admin can remove members" });
      return;
    }

    // Cannot remove the owner
    if (memberId === project.ownerId) {
      res.status(400).json({ error: "Cannot remove the project owner" });
      return;
    }

    const removed = await projectRepository.removeMember(projectId, memberId);
    if (!removed) {
      res.status(404).json({ error: "Member not found in project" });
      return;
    }

    res.json({ message: "Member removed successfully" });
  } catch (error) {
    next(error);
  }
});

export default router;