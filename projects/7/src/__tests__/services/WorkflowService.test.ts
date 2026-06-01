import { WorkflowService } from '../../services/WorkflowService';
import { Workflow } from '../../core/domain/Workflow';

describe('WorkflowService', () => {
  let service: WorkflowService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByProjectId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new WorkflowService(mockRepository);
  });

  it('should create workflow', async () => {
    const workflowData = {
      projectId: 'proj-1',
      name: 'Default Workflow',
      stages: ['todo', 'done'],
    };
    const workflow = new Workflow({
      id: 'wf-1',
      ...workflowData,
      currentStage: 'todo',
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(workflow);
    const result = await service.createWorkflow(workflowData);
    expect(result.stages).toContain('done');
  });

  it('should advance workflow stage', async () => {
    const workflow = new Workflow({
      id: 'wf-1',
      projectId: 'proj-1',
      name: 'WF',
      stages: ['todo', 'in_progress', 'done'],
      currentStage: 'todo',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(workflow);
    mockRepository.update.mockResolvedValue(workflow);
    const result = await service.advanceWorkflow('wf-1');
    expect(result.currentStage).toBe('in_progress');
  });

  it('should revert workflow stage', async () => {
    const workflow = new Workflow({
      id: 'wf-1',
      projectId: 'proj-1',
      name: 'WF',
      stages: ['todo', 'in_progress', 'done'],
      currentStage: 'in_progress',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(workflow);
    mockRepository.update.mockResolvedValue(workflow);
    const result = await service.revertWorkflow('wf-1');
    expect(result.currentStage).toBe('todo');
  });

  it('should add stage to workflow', async () => {
    const workflow = new Workflow({
      id: 'wf-1',
      projectId: 'proj-1',
      name: 'WF',
      stages: ['todo', 'done'],
      currentStage: 'todo',
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(workflow);
    mockRepository.update.mockResolvedValue(workflow);
    const result = await service.addStage('wf-1', 'review');
    expect(result.stages).toContain('review');
  });
});