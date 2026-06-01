import { v4 as uuidv4 } from 'uuid';

// ============================================================
// DOMAIN ENTITY CONSTRUCTORS & VALIDATORS (Unit Tests)
// ============================================================

// --- Mock Domain Logic (for testing) ---

interface User {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  role: 'user' | 'admin';
  createdAt: Date;
  updatedAt: Date;
}

interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'review' | 'done' | 'blocked';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assigneeId: string | null;
  createdBy: string;
  dueDate: Date | null;
  estimatedHours: number | null;
  actualHours: number | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

interface Project {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  status: 'active' | 'archived' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

// --- Domain Validators ---

function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validateTaskStatus(status: string): status is Task['status'] {
  return ['todo', 'in_progress', 'review', 'done', 'blocked'].includes(status);
}

function validateTaskPriority(priority: string): priority is Task['priority'] {
  return ['low', 'medium', 'high', 'critical'].includes(priority);
}

function validateProjectStatus(status: string): status is Project['status'] {
  return ['active', 'archived', 'completed'].includes(status);
}

function validateUserRole(role: string): role is User['role'] {
  return ['user', 'admin'].includes(role);
}

function createUser(email: string, username: string, passwordHash: string, role: string = 'user'): User | null {
  if (!validateEmail(email)) return null;
  if (!username || username.length < 3) return null;
  if (!passwordHash || passwordHash.length < 10) return null; // bcrypt hashes are longer
  if (!validateUserRole(role)) return null;

  return {
    id: uuidv4(),
    email,
    username,
    passwordHash,
    role: role as User['role'],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function createTask(
  projectId: string,
  title: string,
  createdBy: string,
  status: string = 'todo',
  priority: string = 'medium',
  assigneeId: string | null = null,
  dueDate: Date | null = null,
  estimatedHours: number | null = null
): Task | null {
  if (!projectId || !title || title.length < 1) return null;
  if (!createdBy) return null;
  if (!validateTaskStatus(status)) return null;
  if (!validateTaskPriority(priority)) return null;
  if (estimatedHours !== null && (estimatedHours < 0 || estimatedHours > 1000)) return null;

  return {
    id: uuidv4(),
    projectId,
    title,
    description: null,
    status: status as Task['status'],
    priority: priority as Task['priority'],
    assigneeId,
    createdBy,
    dueDate,
    estimatedHours,
    actualHours: null,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function createProject(name: string, ownerId: string, description: string | null = null, status: string = 'active'): Project | null {
  if (!name || name.length < 1 || name.length > 255) return null;
  if (!ownerId) return null;
  if (!validateProjectStatus(status)) return null;

  return {
    id: uuidv4(),
    name,
    description,
    ownerId,
    status: status as Project['status'],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

// ============================================================
// UNIT TESTS
// ============================================================

describe('Domain Entity Validators', () => {
  describe('validateEmail', () => {
    test('should return true for valid email', () => {
      expect(validateEmail('user@example.com')).toBe(true);
    });

    test('should return false for invalid email', () => {
      expect(validateEmail('invalid-email')).toBe(false);
      expect(validateEmail('')).toBe(false);
      expect(validateEmail('user@')).toBe(false);
    });
  });

  describe('validateTaskStatus', () => {
    test('should return true for valid statuses', () => {
      expect(validateTaskStatus('todo')).toBe(true);
      expect(validateTaskStatus('in_progress')).toBe(true);
      expect(validateTaskStatus('review')).toBe(true);
      expect(validateTaskStatus('done')).toBe(true);
      expect(validateTaskStatus('blocked')).toBe(true);
    });

    test('should return false for invalid status', () => {
      expect(validateTaskStatus('invalid')).toBe(false);
      expect(validateTaskStatus('')).toBe(false);
    });
  });

  describe('validateTaskPriority', () => {
    test('should return true for valid priorities', () => {
      expect(validateTaskPriority('low')).toBe(true);
      expect(validateTaskPriority('medium')).toBe(true);
      expect(validateTaskPriority('high')).toBe(true);
      expect(validateTaskPriority('critical')).toBe(true);
    });

    test('should return false for invalid priority', () => {
      expect(validateTaskPriority('urgent')).toBe(false);
    });
  });

  describe('validateProjectStatus', () => {
    test('should return true for valid project statuses', () => {
      expect(validateProjectStatus('active')).toBe(true);
      expect(validateProjectStatus('archived')).toBe(true);
      expect(validateProjectStatus('completed')).toBe(true);
    });

    test('should return false for invalid project status', () => {
      expect(validateProjectStatus('deleted')).toBe(false);
    });
  });

  describe('validateUserRole', () => {
    test('should return true for valid roles', () => {
      expect(validateUserRole('user')).toBe(true);
      expect(validateUserRole('admin')).toBe(true);
    });

    test('should return false for invalid role', () => {
      expect(validateUserRole('superadmin')).toBe(false);
    });
  });
});

describe('Domain Entity Constructors', () => {
  describe('createUser', () => {
    test('should create a valid user', () => {
      const user = createUser('test@example.com', 'testuser', '$2b$10$abcdefghijklmnopqrstuv');
      expect(user).not.toBeNull();
      expect(user!.email).toBe('test@example.com');
      expect(user!.username).toBe('testuser');
      expect(user!.role).toBe('user');
      expect(user!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    });

    test('should return null for invalid email', () => {
      expect(createUser('invalid', 'testuser', 'hash123')).toBeNull();
    });

    test('should return null for short username', () => {
      expect(createUser('test@example.com', 'ab', 'hash123')).toBeNull();
    });

    test('should return null for short password hash', () => {
      expect(createUser('test@example.com', 'testuser', 'short')).toBeNull();
    });

    test('should create admin user when role is admin', () => {
      const user = createUser('admin@example.com', 'adminuser', '$2b$10$abcdefghijklmnopqrstuv', 'admin');
      expect(user).not.toBeNull();
      expect(user!.role).toBe('admin');
    });

    test('should return null for invalid role', () => {
      expect(createUser('test@example.com', 'testuser', '$2b$10$abcdefghijklmnopqrstuv', 'superadmin')).toBeNull();
    });
  });

  describe('createTask', () => {
    const projectId = uuidv4();
    const userId = uuidv4();

    test('should create a valid task with defaults', () => {
      const task = createTask(projectId, 'Test Task', userId);
      expect(task).not.toBeNull();
      expect(task!.title).toBe('Test Task');
      expect(task!.status).toBe('todo');
      expect(task!.priority).toBe('medium');
      expect(task!.sortOrder).toBe(0);
    });

    test('should create a task with custom status and priority', () => {
      const task = createTask(projectId, 'Important Task', userId, 'in_progress', 'high');
      expect(task).not.toBeNull();
      expect(task!.status).toBe('in_progress');
      expect(task!.priority).toBe('high');
    });

    test('should return null for empty title', () => {
      expect(createTask(projectId, '', userId)).toBeNull();
    });

    test('should return null for invalid status', () => {
      expect(createTask(projectId, 'Task', userId, 'invalid_status')).toBeNull();
    });

    test('should return null for invalid priority', () => {
      expect(createTask(projectId, 'Task', userId, 'todo', 'urgent')).toBeNull();
    });

    test('should return null for negative estimated hours', () => {
      expect(createTask(projectId, 'Task', userId, 'todo', 'medium', null, null, -1)).toBeNull();
    });

    test('should create task with assignee and due date', () => {
      const assigneeId = uuidv4();
      const dueDate = new Date('2025-12-31');
      const task = createTask(projectId, 'Assigned Task', userId, 'todo', 'medium', assigneeId, dueDate);
      expect(task).not.toBeNull();
      expect(task!.assigneeId).toBe(assigneeId);
      expect(task!.dueDate).toEqual(dueDate);
    });

    test('should return null for missing projectId', () => {
      expect(createTask('', 'Task', userId)).toBeNull();
    });

    test('should return null for missing createdBy', () => {
      expect(createTask(projectId, 'Task', '')).toBeNull();
    });
  });

  describe('createProject', () => {
    const ownerId = uuidv4();

    test('should create a valid project', () => {
      const project = createProject('My Project', ownerId);
      expect(project).not.toBeNull();
      expect(project!.name).toBe('My Project');
      expect(project!.status).toBe('active');
    });

    test('should create a project with description', () => {
      const project = createProject('Project with Desc', ownerId, 'This is a description');
      expect(project).not.toBeNull();
      expect(project!.description).toBe('This is a description');
    });

    test('should create a completed project', () => {
      const project = createProject('Completed Project', ownerId, null, 'completed');
      expect(project).not.toBeNull();
      expect(project!.status).toBe('completed');
    });

    test('should return null for empty name', () => {
      expect(createProject('', ownerId)).toBeNull();
    });

    test('should return null for name longer than 255 chars', () => {
      const longName = 'a'.repeat(256);
      expect(createProject(longName, ownerId)).toBeNull();
    });

    test('should return null for missing ownerId', () => {
      expect(createProject('Project', '')).toBeNull();
    });

    test('should return null for invalid status', () => {
      expect(createProject('Project', ownerId, null, 'invalid')).toBeNull();
    });
  });
});