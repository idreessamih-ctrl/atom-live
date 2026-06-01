import { Router } from "express";
import { authenticate, authorize } from '../middleware/auth';
import { auditLog } from '../middleware/auditLog';
import { userRepository } from '../domain/repositories/UserRepository';

const router = Router();

router.get("/", authenticate, authorize("users.read"), async (req, res, next) => {
  try {
    const users = await userRepository.findAll(req.user!.companyId);
    res.json({ success: true, data: users.map(u => u.toJSON()) });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", authenticate, authorize("users.read"), async (req, res, next) => {
  try {
    const user = await userRepository.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "User not found" } });
    }
    res.json({ success: true, data: user.toJSON() });
  } catch (error) {
    next(error);
  }
});

// ... additional CRUD routes

export const userRoutes = router;