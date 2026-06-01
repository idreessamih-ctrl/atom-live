import { Hono } from "hono";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import { db } from "../config/database";
import { users } from "../schema";
import { generateToken } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { createRateLimiter } from "../middleware/rateLimiter";

const router = new Hono();
const rateLimiter = createRateLimiter(60000, 10);

const registerSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(1, "Name is required"),
  role: z.string().optional().default("user"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

router.post("/register", rateLimiter, async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = registerSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const existingUser = await db.select()
      .from(users)
      .where(eq(users.email, validationResult.data.email))
      .all();

    if (existingUser.length > 0) {
      throw new AppError("Email already registered", 409);
    }

    const passwordHash = await bcrypt.hash(validationResult.data.password, 10);
    const userId = uuidv4();
    const now = new Date().toISOString();

    await db.insert(users).values({
      id: userId,
      email: validationResult.data.email,
      passwordHash: passwordHash,
      name: validationResult.data.name,
      role: validationResult.data.role,
      createdAt: now,
      updatedAt: now,
    }).run();

    const token = generateToken({
      userId,
      email: validationResult.data.email,
      role: validationResult.data.role,
    });

    c.status(201);
    return c.json({
      message: "User registered successfully",
      token,
      user: {
        id: userId,
        email: validationResult.data.email,
        name: validationResult.data.name,
        role: validationResult.data.role,
      },
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Registration failed", 500);
  }
});

router.post("/login", rateLimiter, async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = loginSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const userRows = await db.select()
      .from(users)
      .where(eq(users.email, validationResult.data.email))
      .all();

    if (userRows.length === 0) {
      throw new AppError("Invalid email or password", 401);
    }

    const user = userRows[0];
    const isValidPassword = await bcrypt.compare(
      validationResult.data.password,
      user.passwordHash
    );

    if (!isValidPassword) {
      throw new AppError("Invalid email or password", 401);
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return c.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Login failed", 500);
  }
});

export default router;