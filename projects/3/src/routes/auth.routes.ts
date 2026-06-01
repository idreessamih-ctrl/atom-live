import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { userRepository } from "../domain/repositories/UserRepository";
import { AppError } from "../domain/entities/AppError";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

const registerSchema = z.object({
  tenantId: z.string().uuid("Invalid tenant ID"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
});

const loginSchema = z.object({
  tenantId: z.string().uuid("Invalid tenant ID"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

router.post("/register", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = registerSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const { tenantId, email, password, firstName, lastName } = validationResult.data;

    const existingUser = await userRepository.findByEmail(tenantId, email);
    if (existingUser) {
      throw new AppError("User with this email already exists in this tenant", 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await userRepository.create({
      tenantId,
      email,
      passwordHash,
      firstName,
      lastName,
    });

    const token = jwt.sign(
      { userId: user.id, tenantId: user.tenantId },
      process.env.JWT_SECRET || "taskflow-secret-key",
      { expiresIn: "24h" }
    );

    res.status(201).json({
      status: "success",
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = loginSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const { tenantId, email, password } = validationResult.data;

    const user = await userRepository.findByEmail(tenantId, email);
    if (!user) {
      throw new AppError("Invalid credentials", 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError("Invalid credentials", 401);
    }

    const token = jwt.sign(
      { userId: user.id, tenantId: user.tenantId },
      process.env.JWT_SECRET || "taskflow-secret-key",
      { expiresIn: "24h" }
    );

    await userRepository.update(user.id, {
      lastLoginAt: new Date().toISOString(),
    });

    res.json({
      status: "success",
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.userId) {
      throw new AppError("Not authenticated", 401);
    }

    const user = await userRepository.findById(req.userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    res.json({
      status: "success",
      data: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;