import { Milestone } from '../../../core/domain/Milestone';

describe('Milestone Domain Entity', () => {
  const validMilestoneProps = {
    id: 'ms-1',
    projectId: 'proj-1',
    name: 'MVP Release',
    description: 'First public release',
    dueDate: new Date('2024-03-01'),
    taskIds: ['task-1', 'task-2'],
    status: 'pending' as const,
    createdAt: new Date('2024-01-01'),
  };

  it('should create a Milestone with tasks', () => {
    const ms = new Milestone(validMilestoneProps);
    expect(ms.taskIds).toContain('task-1');
    expect(ms.taskIds.length).toBe(2);
  });

  it('should add task correctly', () => {
    const ms = new Milestone(validMilestoneProps);
    ms.addTask('task-3');
    expect(ms.taskIds).toContain('task-3');
  });

  it('should remove task correctly', () => {
    const ms = new Milestone(validMilestoneProps);
    ms.removeTask('task-1');
    expect(ms.taskIds).not.toContain('task-1');
  });

  it('should check if milestone is overdue', () => {
    const overdueMs = new Milestone({ ...validMilestoneProps, dueDate: new Date('2023-01-01') });
    expect(overdueMs.isOverdue()).toBe(true);
  });

  it('should complete milestone', () => {
    const ms = new Milestone(validMilestoneProps);
    ms.complete();
    expect(ms.status).toBe('completed');
  });

  it('should handle large task arrays', () => {
    const manyTasks = Array.from({ length: 50 }, (_, i) => `task-${i}`);
    const ms = new Milestone({ ...validMilestoneProps, taskIds: manyTasks });
    expect(ms.taskIds.length).toBe(50);
  });
});