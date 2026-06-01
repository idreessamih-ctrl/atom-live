import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UserRepository } from '../domain/repositories/UserRepository';
import { User } from '../domain/entities/User';
import { AppError } from '../middleware/errorHandler';
import rateLimit from 'express-rate-limit';

const router = Router();
const userRepository = new UserRepository();

const registerSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().min(1, 'Display name is required').max(100),
  role: z.enum(['admin', 'project_manager', 'developer', 'viewer']).optional().default('developer'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { status: 'error', message: 'Too many authentication attempts. Please try again later.' },
});

// POST /api/auth/register
router.post('/register', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = registerSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const { email, password, displayName, role } = validationResult.data;

    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      throw new AppError(409, 'A user with this email already exists');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = new User({
      email,
      passwordHash,
      displayName,
      role,
    });

    const createdUser = await userRepository.create(user);

    const jwtSecret = process.env.JWT_SECRET || 'task-planner-jwt-secret-key-2024';
    const token = jwt.sign(
      { userId: createdUser.userId, email: createdUser.email },
      jwtSecret,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      status: 'success',
      data: {
        user: createdUser.toJSON(),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validationResult = loginSchema.safeParse(req.body);
    if (!validationResult.success) {
      const messages = validationResult.error.issues.map((issue) => issue.message);
      res.status(400).json({ status: 'error', message: 'Validation failed', errors: messages });
      return;
    }

    const { email, password } = validationResult.data;

    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError(401, 'Invalid email or password');
    }

    const jwtSecret = process.env.JWT_SECRET || 'task-planner-jwt-secret-key-2024';
    const token = jwt.sign(
      { userId: user.userId, email: user.email },
      jwtSecret,
      { expiresIn: '24h' }
    );

    res.status(200).json({
      status: 'success',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;