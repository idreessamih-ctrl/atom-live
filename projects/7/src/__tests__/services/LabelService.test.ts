import { LabelService } from '../../services/LabelService';
import { Label } from '../../core/domain/Label';

describe('LabelService', () => {
  let service: LabelService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByProjectId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new LabelService(mockRepository);
  });

  it('should create label', async () => {
    const labelData = {
      name: 'bug',
      color: '#ff0000',
      projectId: 'proj-1',
    };
    const label = new Label({
      id: 'label-1',
      ...labelData,
      taskIds: [],
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(label);
    const result = await service.createLabel(labelData);
    expect(result.name).toBe('bug');
  });

  it('should add task to label', async () => {
    const label = new Label({
      id: 'label-1',
      name: 'bug',
      color: '#ff0000',
      projectId: 'proj-1',
      taskIds: [],
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(label);
    mockRepository.update.mockResolvedValue(label);
    const result = await service.addTaskToLabel('label-1', 'task-1');
    expect(result.taskIds).toContain('task-1');
  });

  it('should remove task from label', async () => {
    const label = new Label({
      id: 'label-1',
      name: 'bug',
      color: '#ff0000',
      projectId: 'proj-1',
      taskIds: ['task-1'],
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(label);
    mockRepository.update.mockResolvedValue(label);
    const result = await service.removeTaskFromLabel('label-1', 'task-1');
    expect(result.taskIds).not.toContain('task-1');
  });

  it('should get labels by project', async () => {
    const labels = [
      new Label({ id: 'label-1', name: 'bug', color: '#ff0000', projectId: 'proj-1', taskIds: [], createdAt: new Date() }),
    ];
    mockRepository.findByProjectId.mockResolvedValue(labels);
    const result = await service.getLabelsByProject('proj-1');
    expect(result.length).toBe(1);
  });
});