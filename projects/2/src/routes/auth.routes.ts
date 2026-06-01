import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { userRepository } from "../domain/repositories/UserRepository";
import { AppError } from "../utils/AppError";
import { authenticate } from "../middleware/auth";

const router = Router();

const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().max(100).default(""),
  lastName: z.string().max(100).default(""),
  tenantId: z.string().uuid("Invalid tenant ID"),
  role: z.enum(["admin", "org_admin", "member"]).default("member"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  tenantId: z.string().uuid("Invalid tenant ID"),
});

router.post("/register", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = registerSchema.safeParse(req.body);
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

    const { email, password, firstName, lastName, tenantId, role } = validationResult.data;

    const existingUser = await userRepository.findByEmail(email, tenantId);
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
      role,
      isActive: true,
    });

    const secret = process.env.JWT_SECRET || "your-super-secret-jwt-key-change-in-production";
    const expiresIn = process.env.JWT_EXPIRES_IN || "7d";

    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: user.tenantId,
        role: user.role,
      },
      secret,
      { expiresIn }
    );

    res.status(201).json({
      status: "success",
      message: "User registered successfully",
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

    const { email, password, tenantId } = validationResult.data;

    const user = await userRepository.findByEmail(email, tenantId);
    if (!user) {
      throw new AppError("Invalid email or password", 401);
    }

    if (!user.isActive) {
      throw new AppError("Account is deactivated. Contact your administrator.", 403);
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      throw new AppError("Invalid email or password", 401);
    }

    const secret = process.env.JWT_SECRET || "your-super-secret-jwt-key-change-in-production";
    const expiresIn = process.env.JWT_EXPIRES_IN || "7d";

    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: user.tenantId,
        role: user.role,
      },
      secret,
      { expiresIn }
    );

    res.status(200).json({
      status: "success",
      message: "Login successful",
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await userRepository.findById(req.user!.userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    res.status(200).json({
      status: "success",
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.put("/profile", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updateSchema = z.object({
      firstName: z.string().max(100).optional(),
      lastName: z.string().max(100).optional(),
      dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD format").optional(),
    });

    const validationResult = updateSchema.safeParse(req.body);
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

    const updatedUser = await userRepository.update(req.user!.userId, validationResult.data);
    if (!updatedUser) {
      throw new AppError("User not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: "Profile updated successfully",
      data: {
        user: updatedUser.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;