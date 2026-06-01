import { TimeEntryService } from '../../services/TimeEntryService';
import { TimeEntry } from '../../core/domain/TimeEntry';

describe('TimeEntryService', () => {
  let service: TimeEntryService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByTaskId: jest.fn(),
      findByUserId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new TimeEntryService(mockRepository);
  });

  it('should create time entry', async () => {
    const entryData = {
      taskId: 'task-1',
      userId: 'user-1',
      startTime: new Date('2024-01-15T09:00:00'),
      endTime: new Date('2024-01-15T17:00:00'),
      description: 'Worked on feature',
    };
    const entry = new TimeEntry({
      id: 'te-1',
      ...entryData,
      tags: [],
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(entry);
    const result = await service.createTimeEntry(entryData);
    expect(result.description).toBe('Worked on feature');
  });

  it('should get time entries by task', async () => {
    const entries = [
      new TimeEntry({ id: 'te-1', taskId: 'task-1', userId: 'user-1', startTime: new Date(), endTime: new Date(), description: '', tags: [], createdAt: new Date() }),
    ];
    mockRepository.findByTaskId.mockResolvedValue(entries);
    const result = await service.getTimeEntriesByTask('task-1');
    expect(result.length).toBe(1);
  });

  it('should get time entries by user', async () => {
    const entries = [
      new TimeEntry({ id: 'te-1', taskId: 'task-1', userId: 'user-1', startTime: new Date(), endTime: new Date(), description: '', tags: [], createdAt: new Date() }),
    ];
    mockRepository.findByUserId.mockResolvedValue(entries);
    const result = await service.getTimeEntriesByUser('user-1');
    expect(result.length).toBe(1);
  });

  it('should delete time entry', async () => {
    mockRepository.delete.mockResolvedValue(true);
    const result = await service.deleteTimeEntry('te-1');
    expect(result).toBe(true);
  });
});