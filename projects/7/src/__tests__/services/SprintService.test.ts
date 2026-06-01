import { SprintService } from '../../services/SprintService';
import { Sprint } from '../../core/domain/Sprint';

describe('SprintService', () => {
  let service: SprintService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByProjectId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new SprintService(mockRepository);
  });

  it('should create sprint', async () => {
    const sprintData = {
      projectId: 'proj-1',
      name: 'Sprint 1',
      goal: 'Complete features',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-14'),
    };
    const sprint = new Sprint({
      id: 'sprint-1',
      ...sprintData,
      taskIds: [],
      status: 'active',
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(sprint);
    const result = await service.createSprint(sprintData);
    expect(result.name).toBe('Sprint 1');
  });

  it('should add task to sprint', async () => {
    const sprint = new Sprint({
      id: 'sprint-1',
      projectId: 'proj-1',
      name: 'Sprint 1',
      goal: 'Goal',
      taskIds: [],
      startDate: new Date(),
      endDate: new Date(),
      status: 'active',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(sprint);
    mockRepository.update.mockResolvedValue(sprint);
    const result = await service.addTaskToSprint('sprint-1', 'task-1');
    expect(result.taskIds).toContain('task-1');
  });

  it('should remove task from sprint', async () => {
    const sprint = new Sprint({
      id: 'sprint-1',
      projectId: 'proj-1',
      name: 'Sprint 1',
      goal: 'Goal',
      taskIds: ['task-1'],
      startDate: new Date(),
      endDate: new Date(),
      status: 'active',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(sprint);
    mockRepository.update.mockResolvedValue(sprint);
    const result = await service.removeTaskFromSprint('sprint-1', 'task-1');
    expect(result.taskIds).not.toContain('task-1');
  });

  it('should complete sprint', async () => {
    const sprint = new Sprint({
      id: 'sprint-1',
      projectId: 'proj-1',
      name: 'Sprint 1',
      goal: 'Goal',
      taskIds: [],
      startDate: new Date(),
      endDate: new Date(),
      status: 'active',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(sprint);
    mockRepository.update.mockResolvedValue(sprint);
    const result = await service.completeSprint('sprint-1');
    expect(result.status).toBe('completed');
  });
});