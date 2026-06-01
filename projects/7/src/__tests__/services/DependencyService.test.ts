import { DependencyService } from '../../services/DependencyService';
import { Dependency } from '../../core/domain/Dependency';

describe('DependencyService', () => {
  let service: DependencyService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByTaskId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new DependencyService(mockRepository);
  });

  it('should create dependency', async () => {
    const depData = {
      taskId: 'task-2',
      dependsOnTaskId: 'task-1',
      dependencyType: 'blocking' as const,
    };
    const dep = new Dependency({
      id: 'dep-1',
      ...depData,
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(dep);
    const result = await service.createDependency(depData);
    expect(result.dependencyType).toBe('blocking');
  });

  it('should find dependencies by task', async () => {
    const deps = [
      new Dependency({ id: 'dep-1', taskId: 'task-2', dependsOnTaskId: 'task-1', dependencyType: 'blocking', createdAt: new Date() }),
    ];
    mockRepository.findByTaskId.mockResolvedValue(deps);
    const result = await service.getDependenciesForTask('task-2');
    expect(result.length).toBe(1);
  });

  it('should delete dependency', async () => {
    mockRepository.delete.mockResolvedValue(true);
    const result = await service.deleteDependency('dep-1');
    expect(result).toBe(true);
  });

  it('should throw on circular dependency', async () => {
    mockRepository.findByTaskId.mockResolvedValue([
      new Dependency({ id: 'dep-1', taskId: 'task-1', dependsOnTaskId: 'task-2', dependencyType: 'blocking', createdAt: new Date() }),
    ]);
    await expect(service.createDependency({ taskId: 'task-1', dependsOnTaskId: 'task-2', dependencyType: 'blocking' })).rejects.toThrow();
  });
});