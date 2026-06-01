import { TaskService } from '../../services/TaskService';
import { Task } from '../../core/domain/Task';

describe('TaskService', () => {
  let service: TaskService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByPlannerId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new TaskService(mockRepository);
  });

  it('should create a task', async () => {
    const taskData = {
      plannerId: 'planner-1',
      title: 'Test task',
      priority: 'high' as const,
    };
    const task = new Task({
      id: 'task-1',
      ...taskData,
      description: '',
      status: 'pending',
      assignedTo: [],
      dueDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(task);
    const result = await service.createTask(taskData);
    expect(result.title).toBe('Test task');
  });

  it('should assign users to task', async () => {
    const task = new Task({
      id: 'task-1',
      plannerId: 'planner-1',
      title: 'Test',
      description: '',
      status: 'pending',
      assignedTo: [],
      priority: 'high',
      dueDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(task);
    mockRepository.update.mockResolvedValue(task);
    const result = await service.assignUsers('task-1', ['user-1', 'user-2']);
    expect(result.assignedTo).toEqual(['user-1', 'user-2']);
  });

  it('should update task status with validation', async () => {
    const task = new Task({
      id: 'task-1',
      plannerId: 'planner-1',
      title: 'Test',
      description: '',
      status: 'pending',
      assignedTo: [],
      priority: 'high',
      dueDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(task);
    mockRepository.update.mockResolvedValue(task);
    const result = await service.updateStatus('task-1', 'in_progress');
    expect(result.status).toBe('in_progress');
  });

  it('should throw on invalid status transition', async () => {
    const task = new Task({
      id: 'task-1',
      plannerId: 'planner-1',
      title: 'Test',
      description: '',
      status: 'pending',
      assignedTo: [],
      priority: 'high',
      dueDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(task);
    await expect(service.updateStatus('task-1', 'completed')).rejects.toThrow();
  });

  it('should get tasks by planner', async () => {
    const tasks = [
      new Task({ id: 'task-1', plannerId: 'planner-1', title: 'Task 1', description: '', status: 'pending', assignedTo: [], priority: 'high', dueDate: new Date(), createdAt: new Date(), updatedAt: new Date() }),
    ];
    mockRepository.findByPlannerId.mockResolvedValue(tasks);
    const result = await service.getTasksByPlanner('planner-1');
    expect(result.length).toBe(1);
  });
});