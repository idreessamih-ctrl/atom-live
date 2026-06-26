import { Hono } from 'hono';
import { cors } from 'hono/cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { authMiddleware } from './middleware/auth.middleware';
import { todoRepository } from './repositories/todo.repository';
import { userRepository } from './repositories/user.repository';
import { TodoCreateInput, TodoUpdateInput } from './domain/entities/entities';

const app = new Hono();
app.use('*', cors());

const JWT_SECRET = process.env.JWT_SECRET || 'change-me';
const PORT = parseInt(process.env.PORT || '3000', 10);

// ── Auth Routes ──────────────────────────────────────────────

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

app.post('/api/auth/register', zValidator('json', registerSchema), async (c) => {
  try {
    const body = c.req.valid('json');
    const existing = await userRepository.findByEmail(body.email);
    if (existing) {
      c.status(409);
      return c.json({ success: false, error: { code: 'EMAIL_EXISTS', message: 'Email already registered' } });
    }
    const password_hash = await bcrypt.hash(body.password, 10);
    const user = await userRepository.create({ email: body.email, password_hash, name: body.name });
    const token = jwtSign({ user_id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    return c.json({ success: true, data: { user, token } }, 201);
  } catch (err) {
    c.status(500);
    return c.json({ success: false, error: { code: 'INTERNAL', message: (err as Error).message } });
  }
});

app.post('/api/auth/login', zValidator('json', loginSchema), async (c) => {
  try {
    const body = c.req.valid('json');
    const user = await userRepository.findByEmail(body.email);
    if (!user) {
      c.status(401);
      return c.json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }
    const valid = await compare(body.password, user.password_hash);
    if (!valid) {
      c.status(401);
      return c.json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }
    const token = jwtSign({ user_id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    return c.json({
      success: true,
      data: {
        user: { id: user.id, email: user.email, name: user.name, created_at: user.created_at },
        token,
      },
    });
  } catch (err) {
    c.status(500);
    return c.json({ success: false, error: { code: 'INTERNAL', message: (err as Error).message } });
  }
});

app.get('/api/auth/me', authMiddleware, async (c) => {
  const userId = c.get('userId');
  const user = await userRepository.findById(userId);
  if (!user) {
    c.status(404);
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
  }
  return c.json({ success: true, data: { id: user.id, email: user.email, name: user.name, created_at: user.created_at } });
});

// ── Todo Routes ──────────────────────────────────────────────

const todoCreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  due_date: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const todoUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  completed: z.boolean().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  due_date: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

app.get('/api/todos', authMiddleware, async (c) => {
  const userId = c.get('userId');
  const params = {
    completed: c.req.query('completed') === 'true' ? true : c.req.query('completed') === 'false' ? false : undefined,
    priority: c.req.query('priority') as 'low' | 'medium' | 'high' | undefined,
    category: c.req.query('category'),
    search: c.req.query('search'),
    due_date_from: c.req.query('due_date_from'),
    due_date_to: c.req.query('due_date_to'),
    page: parseInt(c.req.query('page') || '1', 10),
    limit: parseInt(c.req.query('limit') || '20', 10),
    sort_by: c.req.query('sort_by') || 'created_at',
    sort_order: (c.req.query('sort_order') || 'desc') as 'asc' | 'desc',
  };
  const result = await todoRepository.findAll(userId, params);
  return c.json({ success: true, data: result.todos, meta: result.meta });
});

app.get('/api/todos/analytics', authMiddleware, async (c) => {
  const userId = c.get('userId');
  const analytics = await todoRepository.getAnalytics(userId);
  return c.json({ success: true, data: analytics });
});

app.get('/api/todos/:id', authMiddleware, async (c) => {
  const userId = c.get('userId');
  const todo = await todoRepository.findById(c.req.param('id'), userId);
  if (!todo) {
    c.status(404);
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Todo not found' } });
  }
  return c.json({ success: true, data: todo });
});

app.post('/api/todos', authMiddleware, zValidator('json', todoCreateSchema), async (c) => {
  const userId = c.get('userId');
  const body = c.req.valid('json') as TodoCreateInput;
  const todo = await todoRepository.create(userId, body);
  c.status(201);
  return c.json({ success: true, data: todo });
});

app.patch('/api/todos/:id', authMiddleware, zValidator('json', todoUpdateSchema), async (c) => {
  const userId = c.get('userId');
  const body = c.req.valid('json') as TodoUpdateInput;
  const todo = await todoRepository.update(c.req.param('id'), userId, body);
  if (!todo) {
    c.status(404);
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Todo not found' } });
  }
  return c.json({ success: true, data: todo });
});

app.delete('/api/todos/:id', authMiddleware, async (c) => {
  const userId = c.get('userId');
  const deleted = await todoRepository.delete(c.req.param('id'), userId);
  if (!deleted) {
    c.status(404);
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Todo not found' } });
  }
  return c.json({ success: true, data: { deleted: true } });
});

// ── Health ───────────────────────────────────────────────────

app.get('/health', (c) => c.json({ status: 'ok', service: 'TaskForge API' }));

console.log(`Server starting on port ${PORT}...`);

export default {
  port: PORT,
  fetch: app.fetch,
};
