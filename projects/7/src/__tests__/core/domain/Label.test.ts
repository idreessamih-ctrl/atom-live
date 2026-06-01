import { Label } from '../../../core/domain/Label';

describe('Label Domain Entity', () => {
  const validLabelProps = {
    id: 'label-1',
    name: 'bug',
    color: '#ff0000',
    projectId: 'proj-1',
    taskIds: ['task-1', 'task-2'],
    createdAt: new Date('2024-01-01'),
  };

  it('should create a Label with tasks', () => {
    const label = new Label(validLabelProps);
    expect(label.taskIds).toContain('task-1');
    expect(label.taskIds.length).toBe(2);
  });

  it('should add task to label', () => {
    const label = new Label(validLabelProps);
    label.addTask('task-3');
    expect(label.taskIds).toContain('task-3');
  });

  it('should remove task from label', () => {
    const label = new Label(validLabelProps);
    label.removeTask('task-1');
    expect(label.taskIds).not.toContain('task-1');
  });

  it('should handle empty task array', () => {
    const label = new Label({ ...validLabelProps, taskIds: [] });
    expect(label.taskIds).toEqual([]);
  });

  it('should update color correctly', () => {
    const label = new Label(validLabelProps);
    label.updateColor('#00ff00');
    expect(label.color).toBe('#00ff00');
  });
});