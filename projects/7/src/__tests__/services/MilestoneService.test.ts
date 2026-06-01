import { MilestoneService } from '../../services/MilestoneService';
import { Milestone } from '../../core/domain/Milestone';

describe('MilestoneService', () => {
  let service: MilestoneService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByProjectId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new MilestoneService(mockRepository);
  });

  it('should create milestone', async () => {
    const milestoneData = {
      projectId: 'proj-1',
      name: 'MVP',
      description: 'First release',
      dueDate: new Date('2024-03-01'),
    };
    const milestone = new Milestone({
      id: 'ms-1',
      ...milestoneData,
      taskIds: [],
      status: 'pending',
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(milestone);
    const result = await service.createMilestone(milestoneData);
    expect(result.name).toBe('MVP');
  });

  it('should add task to milestone', async () => {
    const milestone = new Milestone({
      id: 'ms-1',
      projectId: 'proj-1',
      name: 'MVP',
      description: '',
      dueDate: new Date(),
      taskIds: [],
      status: 'pending',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(milestone);
    mockRepository.update.mockResolvedValue(milestone);
    const result = await service.addTaskToMilestone('ms-1', 'task-1');
    expect(result.taskIds).toContain('task-1');
  });

  it('should remove task from milestone', async () => {
    const milestone = new Milestone({
      id: 'ms-1',
      projectId: 'proj-1',
      name: 'MVP',
      description: '',
      dueDate: new Date(),
      taskIds: ['task-1'],
      status: 'pending',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(milestone);
    mockRepository.update.mockResolvedValue(milestone);
    const result = await service.removeTaskFromMilestone('ms-1', 'task-1');
    expect(result.taskIds).not.toContain('task-1');
  });

  it('should complete milestone', async () => {
    const milestone = new Milestone({
      id: 'ms-1',
      projectId: 'proj-1',
      name: 'MVP',
      description: '',
      dueDate: new Date(),
      taskIds: [],
      status: 'pending',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(milestone);
    mockRepository.update.mockResolvedValue(milestone);
    const result = await service.completeMilestone('ms-1');
    expect(result.status).toBe('completed');
  });
});