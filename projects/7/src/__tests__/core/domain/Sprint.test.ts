import { Sprint } from '../../../core/domain/Sprint';

describe('Sprint Domain Entity', () => {
  const validSprintProps = {
    id: 'sprint-1',
    projectId: 'proj-1',
    name: 'Sprint 1',
    goal: 'Complete core features',
    taskIds: ['task-1', 'task-2'],
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-01-14'),
    status: 'active' as const,
    createdAt: new Date('2024-01-01'),
  };

  it('should create a Sprint with tasks', () => {
    const sprint = new Sprint(validSprintProps);
    expect(sprint.taskIds).toContain('task-1');
    expect(sprint.taskIds.length).toBe(2);
  });

  it('should add task correctly', () => {
    const sprint = new Sprint(validSprintProps);
    sprint.addTask('task-3');
    expect(sprint.taskIds).toContain('task-3');
    expect(sprint.taskIds.length).toBe(3);
  });

  it('should remove task correctly', () => {
    const sprint = new Sprint(validSprintProps);
    sprint.removeTask('task-1');
    expect(sprint.taskIds).not.toContain('task-1');
  });

  it('should not allow duplicate tasks', () => {
    const sprint = new Sprint(validSprintProps);
    sprint.addTask('task-1');
    expect(sprint.taskIds).toEqual(['task-1', 'task-2']);
  });

  it('should handle empty task array', () => {
    const sprint = new Sprint({ ...validSprintProps, taskIds: [] });
    expect(sprint.taskIds).toEqual([]);
  });

  it('should complete sprint correctly', () => {
    const sprint = new Sprint(validSprintProps);
    sprint.complete();
    expect(sprint.status).toBe('completed');
  });

  it('should check if sprint is overdue', () => {
    const overdueSprint = new Sprint({ ...validSprintProps, endDate: new Date('2023-01-01') });
    expect(overdueSprint.isOverdue()).toBe(true);
  });

  it('should handle large task arrays', () => {
    const manyTasks = Array.from({ length: 100 }, (_, i) => `task-${i}`);
    const sprint = new Sprint({ ...validSprintProps, taskIds: manyTasks });
    expect(sprint.taskIds.length).toBe(100);
  });
});