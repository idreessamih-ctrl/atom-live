import { Dependency } from '../../../core/domain/Dependency';

describe('Dependency Domain Entity', () => {
  const validDependencyProps = {
    id: 'dep-1',
    taskId: 'task-2',
    dependsOnTaskId: 'task-1',
    dependencyType: 'blocking' as const,
    createdAt: new Date('2024-01-15'),
  };

  it('should create a Dependency', () => {
    const dep = new Dependency(validDependencyProps);
    expect(dep.taskId).toBe('task-2');
    expect(dep.dependsOnTaskId).toBe('task-1');
  });

  it('should change dependency type', () => {
    const dep = new Dependency(validDependencyProps);
    dep.changeType('related');
    expect(dep.dependencyType).toBe('related');
  });

  it('should throw on invalid dependency type', () => {
    const dep = new Dependency(validDependencyProps);
    expect(() => dep.changeType('invalid' as any)).toThrow();
  });

  it('should serialize correctly', () => {
    const dep = new Dependency(validDependencyProps);
    const json = dep.toJSON();
    expect(json).toHaveProperty('dependencyType');
  });
});