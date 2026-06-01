// ============================================================
// File: integration.test.ts
// Description: Integration tests validating API endpoints,
// routing logic, and middleware responses for Task Planner API.
// ============================================================

import request from 'supertest';
import express, { Express, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

// --- Mock express app setup ---
// In production, import the actual app. Here we build a minimal test app.
const app: Express = express();
app.use(express.json());

// --- Mock authentication middleware ---
interface AuthenticatedRequest extends Request {
  userId?: string;
  userRole?: string;
}

function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing or malformed token' });
    return;
  }
  // Mock token validation (in production validate JWT)
  const token = authHeader.split(' ')[1];
  if (token === 'invalid-token') {
    res.status(403).json({ error: 'Forbidden: Invalid token' });
    return;
  }
  // Mock decoded user
  req.userId = 'user-12345-uuid';
  req.userRole = 'user';
  next();
}

// --- Mock in-memory store ---
const tasks: any[] = [];
const projects: any[] = [];

// ============================================================
// Mock API Routes (simulating actual controller logic)
// ============================================================

// POST /api/tasks
app.post('/api/tasks', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { projectId, title, description, priority, status } = req.body;

  if (!projectId || !title) {
    res.status(400).json({ error: 'Validation error: projectId and title are required' });
    return;
  }

  if (title.trim().length < 3) {
    res.status(400).json({ error: 'Validation error: title must be at least 3 characters' });
    return;
  }

  const task = {
    id: uuidv4(),
    projectId,
    assigneeId: null,
    title,
    description: description || '',
    priority: priority || 'medium',
    status: status || 'todo',
    dueDate: null,
    estimatedHours: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  tasks.push(task);
  res.status(201).json(task);
});

// GET /api/tasks/:id
app.get('/api/tasks/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const task = tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  res.json(task);
});

// GET /api/projects
app.get('/api/projects', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  res.json(projects);
});

// POST /api/projects
app.post('/api/projects', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { title, description } = req.body;

  if (!title || title.trim().length === 0) {
    res.status(400).json({ error: 'Validation error: title is required' });
    return;
  }

  const project = {
    id: uuidv4(),
    ownerId: req.userId,
    title,
    description: description || '',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  projects.push(project);
  res.status(201).json(project);
});

// ============================================================
// Integration Tests
// ============================================================

describe('Task Planner API Integration Tests', () => {
  let authToken: string;

  beforeAll(() => {
    authToken = 'valid-token-abc123';
  });

  describe('Authentication Middleware', () => {
    test('should return 401 if no auth header', async () => {
      const res = await request(app).post('/api/tasks').send({});
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Unauthorized');
    });

    test('should return 403 if token is invalid', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', 'Bearer invalid-token')
        .send({});
      expect(res.status).toBe(403);
      expect(res.body.error).toContain('Forbidden');
    });

    test('should pass for valid token', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: uuidv4(), title: 'Valid task' });
      expect(res.status).toBe(201);
    });
  });

  describe('POST /api/tasks', () => {
    test('should create a task with valid data', async () => {
      const projectId = uuidv4();
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId, title: 'Integration test task', description: 'Testing', priority: 'high' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.title).toBe('Integration test task');
      expect(res.body.projectId).toBe(projectId);
      expect(res.body.priority).toBe('high');
    });

    test('should return 400 if title is missing', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: uuidv4() });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('title');
    });

    test('should return 400 if title is too short', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: uuidv4(), title: 'AB' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('3 characters');
    });
  });

  describe('GET /api/tasks/:id', () => {
    test('should return task by ID', async () => {
      // First create a task
      const createRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: uuidv4(), title: 'Task to fetch' });

      const taskId = createRes.body.id;

      const res = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(taskId);
      expect(res.body.title).toBe('Task to fetch');
    });

    test('should return 404 for non-existent task', async () => {
      const res = await request(app)
        .get(`/api/tasks/${uuidv4()}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Task not found');
    });
  });

  describe('POST /api/projects', () => {
    test('should create a project with valid data', async () => {
      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'New Integration Project', description: 'Testing project creation' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.title).toBe('New Integration Project');
      expect(res.body.ownerId).toBe('user-12345-uuid');
    });

    test('should return 400 if title is empty', async () => {
      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: '' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('title');
    });
  });

  describe('GET /api/projects', () => {
    test('should return list of projects', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed JSON', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send('not json');

      expect(res.status).toBe(400);
    });
  });
});