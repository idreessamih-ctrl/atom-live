// ============================================================
// File: domain.test.ts
// Description: Unit tests verifying core domain logic, validators,
// constructors, and serialization for Task Planner API.
// ============================================================

import { v4 as uuidv4 } from 'uuid';

// --- Mock domain types (assumed to be defined elsewhere) ---
interface Task {
  id: string;
  projectId: string;
  assigneeId: string | null;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'todo' | 'in_progress' | 'done' | 'blocked';
  dueDate: Date | null;
  estimatedHours: number | null;
  createdAt: Date;
  updatedAt: Date;
}

interface Project {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  status: 'active' | 'archived' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  createdAt: Date;
  updatedAt: Date;
}

// --- Mock validators (assumed to be in src/validators) ---
function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validateTaskTitle(title: string): boolean {
  return title.trim().length >= 3 && title.trim().length <= 255;
}

function validatePriority(priority: string): boolean {
  return ['low', 'medium', 'high', 'critical'].includes(priority);
}

function validateStatus(status: string): boolean {
  return ['todo', 'in_progress', 'done', 'blocked'].includes(status);
}

function validateProjectTitle(title: string): boolean {
  return title.trim().length >= 1 && title.trim().length <= 255;
}

// --- Mock serialization helpers ---
function serializeTask(task: Task): object {
  return {
    id: task.id,
    projectId: task.projectId,
    assigneeId: task.assigneeId,
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate?.toISOString() ?? null,
    estimatedHours: task.estimatedHours,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

function deserializeTask(data: any): Task {
  return {
    id: data.id,
    projectId: data.projectId,
    assigneeId: data.assigneeId ?? null,
    title: data.title,
    description: data.description ?? '',
    priority: data.priority,
    status: data.status,
    dueDate: data.dueDate ? new Date(data.dueDate) : null,
    estimatedHours: data.estimatedHours ?? null,
    createdAt: new Date(data.createdAt),
    updatedAt: new Date(data.updatedAt),
  };
}

// ============================================================
// Unit Tests
// ============================================================

describe('Domain Validators', () => {
  describe('validateEmail', () => {
    test('should accept valid email', () => {
      expect(validateEmail('user@example.com')).toBe(true);
    });

    test('should reject email without @', () => {
      expect(validateEmail('userexample.com')).toBe(false);
    });

    test('should reject empty string', () => {
      expect(validateEmail('')).toBe(false);
    });
  });

  describe('validateTaskTitle', () => {
    test('should accept valid title', () => {
      expect(validateTaskTitle('Implement login feature')).toBe(true);
    });

    test('should reject title shorter than 3 characters', () => {
      expect(validateTaskTitle('AB')).toBe(false);
    });

    test('should reject empty title', () => {
      expect(validateTaskTitle('')).toBe(false);
    });
  });

  describe('validatePriority', () => {
    test('should accept valid priority', () => {
      expect(validatePriority('high')).toBe(true);
    });

    test('should reject invalid priority', () => {
      expect(validatePriority('urgent')).toBe(false);
    });
  });

  describe('validateStatus', () => {
    test('should accept valid status', () => {
      expect(validateStatus('in_progress')).toBe(true);
    });

    test('should reject invalid status', () => {
      expect(validateStatus('cancelled')).toBe(false);
    });
  });

  describe('validateProjectTitle', () => {
    test('should accept valid project title', () => {
      expect(validateProjectTitle('My Project')).toBe(true);
    });

    test('should reject empty project title', () => {
      expect(validateProjectTitle('')).toBe(false);
    });
  });
});

describe('Task Serialization', () => {
  test('should serialize a Task object to plain object', () => {
    const task: Task = {
      id: uuidv4(),
      projectId: uuidv4(),
      assigneeId: uuidv4(),
      title: 'Test task',
      description: 'A description',
      priority: 'medium',
      status: 'todo',
      dueDate: new Date('2025-06-15T10:00:00Z'),
      estimatedHours: 3.5,
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    const serialized = serializeTask(task);

    expect(serialized).toHaveProperty('id', task.id);
    expect(serialized).toHaveProperty('title', 'Test task');
    expect(serialized).toHaveProperty('dueDate', '2025-06-15T10:00:00.000Z');
    expect(serialized).toHaveProperty('estimatedHours', 3.5);
  });

  test('should serialize task with null assignee', () => {
    const task: Task = {
      id: uuidv4(),
      projectId: uuidv4(),
      assigneeId: null,
      title: 'Unassigned task',
      description: '',
      priority: 'low',
      status: 'todo',
      dueDate: null,
      estimatedHours: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const serialized = serializeTask(task);
    expect(serialized.assigneeId).toBeNull();
    expect(serialized.dueDate).toBeNull();
  });

  test('should deserialize a plain object to Task', () => {
    const data = {
      id: uuidv4(),
      projectId: uuidv4(),
      assigneeId: uuidv4(),
      title: 'Deserialized task',
      description: 'From JSON',
      priority: 'high',
      status: 'in_progress',
      dueDate: '2025-07-01T08:00:00.000Z',
      estimatedHours: 2,
      createdAt: '2025-03-01T00:00:00.000Z',
      updatedAt: '2025-03-02T00:00:00.000Z',
    };

    const task = deserializeTask(data);

    expect(task).toBeInstanceOf(Object);
    expect(task.title).toBe('Deserialized task');
    expect(task.dueDate).toBeInstanceOf(Date);
    expect(task.dueDate?.toISOString()).toBe('2025-07-01T08:00:00.000Z');
    expect(task.createdAt).toBeInstanceOf(Date);
  });
});

describe('UUID Construction', () => {
  test('should generate UUID v4 strings', () => {
    const id = uuidv4();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  test('should generate unique UUIDs', () => {
    const id1 = uuidv4();
    const id2 = uuidv4();
    expect(id1).not.toBe(id2);
  });
});