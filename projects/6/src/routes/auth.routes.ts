import { Router, Request, Response, NextFunction } from "express";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserRepository } from "../domain/repositories/UserRepository";
import { authenticateToken } from "../middleware/auth";
import { CreateUserSchema } from "../domain/entities/User";

const router = Router();
const userRepository = new UserRepository();

// POST /auth/register
router.post("/register", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = CreateUserSchema.safeParse(req.body);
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

    const { email, password, displayName, role } = validationResult.data;

    // Check if user already exists
    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      res.status(409).json({ error: "User with this email already exists" });
      return;
    }

    const user = await userRepository.create({
      email,
      password,
      displayName,
      role,
    });

    // Generate JWT token
    const jwtSecret = process.env.JWT_SECRET || "default-secret-change-in-production";
    const token = jwt.sign(
      {
        userId: user.userId,
        email: user.email,
        role: user.role,
      },
      jwtSecret,
      { expiresIn: process.env.JWT_EXPIRES_IN || "24h" }
    );

    res.status(201).json({
      message: "User registered successfully",
      user: user.toJSON(),
      token,
    });
  } catch (error) {
    next(error);
  }
});

// POST /auth/login
router.post("/login", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    // Find user by email
    const user = await userRepository.findByEmail(email);
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Verify password
    const isValidPassword = await userRepository.verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Generate JWT token
    const jwtSecret = process.env.JWT_SECRET || "default-secret-change-in-production";
    const token = jwt.sign(
      {
        userId: user.userId,
        email: user.email,
        role: user.role,
      },
      jwtSecret,
      { expiresIn: process.env.JWT_EXPIRES_IN || "24h" }
    );

    res.json({
      message: "Login successful",
      user: user.toJSON(),
      token,
    });
  } catch (error) {
    next(error);
  }
});

// GET /auth/me
router.get("/me", authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const user = await userRepository.findById(userId);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({ user: user.toJSON() });
  } catch (error) {
    next(error);
  }
});

// POST /auth/logout
router.post("/logout", (_req: Request, res: Response) => {
  // In a stateless JWT setup, logout is handled client-side by removing the token
  // For enhanced security, you could implement a token blacklist
  res.json({ message: "Logged out successfully" });
});

export default router;