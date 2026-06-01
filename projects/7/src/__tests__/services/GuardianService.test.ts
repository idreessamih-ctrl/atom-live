import { GuardianService } from '../../services/GuardianService';
import { Guardian } from '../../core/domain/Guardian';

describe('GuardianService', () => {
  let service: GuardianService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findAll: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new GuardianService(mockRepository);
  });

  it('should create guardian', async () => {
    const guardianData = {
      name: 'Project Lead',
      email: 'lead@example.com',
      role: 'lead' as const,
    };
    const guardian = new Guardian({
      id: 'guard-1',
      ...guardianData,
      permissions: [],
      assignedPlannerIds: [],
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(guardian);
    const result = await service.createGuardian(guardianData);
    expect(result.name).toBe('Project Lead');
  });

  it('should update permissions', async () => {
    const guardian = new Guardian({
      id: 'guard-1',
      name: 'Lead',
      email: 'lead@example.com',
      role: 'lead',
      permissions: ['read'],
      assignedPlannerIds: [],
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(guardian);
    mockRepository.update.mockResolvedValue(guardian);
    const result = await service.updatePermissions('guard-1', ['read', 'write', 'delete']);
    expect(result.permissions).toContain('delete');
    expect(result.permissions.length).toBe(3);
  });

  it('should assign to planner', async () => {
    const guardian = new Guardian({
      id: 'guard-1',
      name: 'Lead',
      email: 'lead@example.com',
      role: 'lead',
      permissions: [],
      assignedPlannerIds: [],
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(guardian);
    mockRepository.update.mockResolvedValue(guardian);
    const result = await service.assignToPlanner('guard-1', 'planner-1');
    expect(result.assignedPlannerIds).toContain('planner-1');
  });

  it('should remove from planner', async () => {
    const guardian = new Guardian({
      id: 'guard-1',
      name: 'Lead',
      email: 'lead@example.com',
      role: 'lead',
      permissions: [],
      assignedPlannerIds: ['planner-1'],
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(guardian);
    mockRepository.update.mockResolvedValue(guardian);
    const result = await service.removeFromPlanner('guard-1', 'planner-1');
    expect(result.assignedPlannerIds).not.toContain('planner-1');
  });
});