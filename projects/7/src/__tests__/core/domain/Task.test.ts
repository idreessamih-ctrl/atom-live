import { Task } from '../../../core/domain/Task';

describe('Task Domain Entity', () => {
  const validTaskProps = {
    id: 'task-1',
    plannerId: 'planner-1',
    title: 'Implement login feature',
    description: 'Build JWT-based authentication',
    status: 'pending' as const,
    assignedTo: ['user-1'],
    priority: 'high' as const,
    dueDate: new Date('2024-02-01'),
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
  };

  it('should create a Task with default empty assignedTo', () => {
    const task = new Task({ ...validTaskProps, assignedTo: [] });
    expect(task.assignedTo).toEqual([]);
  });

  it('should assign multiple users correctly', () => {
    const task = new Task(validTaskProps);
    task.assignUser('user-2');
    task.assignUser('user-3');
    expect(task.assignedTo).toContain('user-2');
    expect(task.assignedTo).toContain('user-3');
    expect(task.assignedTo.length).toBe(3);
  });

  it('should not assign duplicate users', () => {
    const task = new Task(validTaskProps);
    task.assignUser('user-1');
    expect(task.assignedTo).toEqual(['user-1']);
  });

  it('should unassign user correctly', () => {
    const task = new Task(validTaskProps);
    task.unassignUser('user-1');
    expect(task.assignedTo).not.toContain('user-1');
    expect(task.assignedTo.length).toBe(0);
  });

  it('should transition status correctly', () => {
    const task = new Task(validTaskProps);
    task.updateStatus('in_progress');
    expect(task.status).toBe('in_progress');
    task.updateStatus('completed');
    expect(task.status).toBe('completed');
  });

  it('should throw on invalid status transition', () => {
    const task = new Task(validTaskProps);
    expect(() => task.updateStatus('completed')).toThrow();
  });

  it('should calculate overdue correctly', () => {
    const overdueTask = new Task({ ...validTaskProps, dueDate: new Date('2023-01-01') });
    expect(overdueTask.isOverdue()).toBe(true);
  });

  it('should handle large assignedTo arrays', () => {
    const manyUsers = Array.from({ length: 50 }, (_, i) => `user-${i}`);
    const task = new Task({ ...validTaskProps, assignedTo: manyUsers });
    expect(task.assignedTo.length).toBe(50);
  });

  it('should serialize correctly', () => {
    const task = new Task(validTaskProps);
    const json = task.toJSON();
    expect(json).toHaveProperty('assignedTo');
    expect(json.assignedTo).toEqual(['user-1']);
  });
});