import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { projectRepository } from "../domain/repositories/ProjectRepository";
import { AppError } from "../utils/AppError";
import { authenticate, authorize } from "../middleware/auth";

const router = Router();

const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(255),
  description: z.string().default(""),
  status: z.enum(["active", "archived", "completed"]).default("active"),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  status: z.enum(["active", "archived", "completed"]).optional(),
});

router.use(authenticate);

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await projectRepository.findByTenant(req.user!.tenantId);
    res.status(200).json({
      status: "success",
      data: {
        projects: projects.map((p) => p.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/my", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await projectRepository.findByOwner(req.user!.userId);
    res.status(200).json({
      status: "success",
      data: {
        projects: projects.map((p) => p.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/member", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await projectRepository.findByMember(req.user!.userId);
    res.status(200).json({
      status: "success",
      data: {
        projects: projects.map((p) => p.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await projectRepository.findById(req.params.id);
    if (!project) {
      throw new AppError("Project not found", 404);
    }

    if (project.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    const members = await projectRepository.getMembers(project.id);

    res.status(200).json({
      status: "success",
      data: {
        project: project.toJSON(),
        members,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = createProjectSchema.safeParse(req.body);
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

    const project = await projectRepository.create({
      ...validationResult.data,
      tenantId: req.user!.tenantId,
      ownerId: req.user!.userId,
    });

    res.status(201).json({
      status: "success",
      message: "Project created successfully",
      data: {
        project: project.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existingProject = await projectRepository.findById(req.params.id);
    if (!existingProject) {
      throw new AppError("Project not found", 404);
    }

    if (existingProject.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    const validationResult = updateProjectSchema.safeParse(req.body);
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

    const updatedProject = await projectRepository.update(req.params.id, validationResult.data);
    if (!updatedProject) {
      throw new AppError("Project not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: "Project updated successfully",
      data: {
        project: updatedProject.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authorize("admin", "org_admin"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existingProject = await projectRepository.findById(req.params.id);
    if (!existingProject) {
      throw new AppError("Project not found", 404);
    }

    if (existingProject.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    await projectRepository.delete(req.params.id);

    res.status(200).json({
      status: "success",
      message: "Project deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

router.post("/:id/members", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const addMemberSchema = z.object({
      userId: z.string().uuid("Invalid user ID"),
      role: z.enum(["member", "admin"]).default("member"),
    });

    const validationResult = addMemberSchema.safeParse(req.body);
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

    const existingProject = await projectRepository.findById(req.params.id);
    if (!existingProject) {
      throw new AppError("Project not found", 404);
    }

    if (existingProject.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    await projectRepository.addMember(req.params.id, validationResult.data.userId, validationResult.data.role);

    res.status(200).json({
      status: "success",
      message: "Member added successfully",
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id/members/:userId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existingProject = await projectRepository.findById(req.params.id);
    if (!existingProject) {
      throw new AppError("Project not found", 404);
    }

    if (existingProject.tenantId !== req.user!.tenantId) {
      throw new AppError("Access denied to this project", 403);
    }

    await projectRepository.removeMember(req.params.id, req.params.userId);

    res.status(200).json({
      status: "success",
      message: "Member removed successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;