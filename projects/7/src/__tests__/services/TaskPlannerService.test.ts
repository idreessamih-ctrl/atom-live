import { TaskPlannerService } from '../../services/TaskPlannerService';
import { TaskPlanner } from '../../core/domain/TaskPlanner';

describe('TaskPlannerService', () => {
  let service: TaskPlannerService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findAll: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new TaskPlannerService(mockRepository);
  });

  it('should create a planner', async () => {
    const plannerData = {
      projectId: 'proj-1',
      name: 'Sprint Planning',
      createdBy: 'user-1',
    };
    mockRepository.save.mockResolvedValue(new TaskPlanner({ id: 'planner-1', ...plannerData, guardianIds: [], createdAt: new Date(), updatedAt: new Date() }));
    const result = await service.createPlanner(plannerData);
    expect(result).toBeDefined();
    expect(result.name).toBe('Sprint Planning');
  });

  it('should get planner by id', async () => {
    const planner = new TaskPlanner({ id: 'planner-1', projectId: 'proj-1', name: 'Test', createdBy: 'user-1', guardianIds: [], createdAt: new Date(), updatedAt: new Date() });
    mockRepository.findById.mockResolvedValue(planner);
    const result = await service.getPlanner('planner-1');
    expect(result).toEqual(planner);
  });

  it('should throw when planner not found', async () => {
    mockRepository.findById.mockResolvedValue(null);
    await expect(service.getPlanner('non-existent')).rejects.toThrow();
  });

  it('should update planner guardians', async () => {
    const planner = new TaskPlanner({ id: 'planner-1', projectId: 'proj-1', name: 'Test', createdBy: 'user-1', guardianIds: ['guard-1'], createdAt: new Date(), updatedAt: new Date() });
    mockRepository.findById.mockResolvedValue(planner);
    mockRepository.update.mockResolvedValue(planner);
    const result = await service.updateGuardians('planner-1', ['guard-2', 'guard-3']);
    expect(result.guardianIds).toEqual(['guard-2', 'guard-3']);
  });

  it('should delete planner', async () => {
    mockRepository.delete.mockResolvedValue(true);
    const result = await service.deletePlanner('planner-1');
    expect(result).toBe(true);
  });

  it('should list all planners for project', async () => {
    const planners = [
      new TaskPlanner({ id: 'planner-1', projectId: 'proj-1', name: 'Sprint 1', createdBy: 'user-1', guardianIds: [], createdAt: new Date(), updatedAt: new Date() }),
      new TaskPlanner({ id: 'planner-2', projectId: 'proj-1', name: 'Sprint 2', createdBy: 'user-1', guardianIds: [], createdAt: new Date(), updatedAt: new Date() }),
    ];
    mockRepository.findAll.mockResolvedValue(planners);
    const result = await service.listPlanners('proj-1');
    expect(result.length).toBe(2);
  });
});