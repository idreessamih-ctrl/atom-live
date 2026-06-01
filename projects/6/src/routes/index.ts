import { Router } from "express";
import authRoutes from "./auth.routes";
import projectRoutes from "./projects.routes";
import taskRoutes from "./tasks.routes";

const router = Router();

// Health check route (mounted separately in server.ts)
// Mount all route modules
router.use("/auth", authRoutes);
router.use("/projects", projectRoutes);
router.use("/tasks", taskRoutes);

export default router;