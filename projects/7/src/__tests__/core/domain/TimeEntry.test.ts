import { TimeEntry } from '../../../core/domain/TimeEntry';

describe('TimeEntry Domain Entity', () => {
  const validTimeEntryProps = {
    id: 'te-1',
    taskId: 'task-1',
    userId: 'user-1',
    startTime: new Date('2024-01-15T09:00:00'),
    endTime: new Date('2024-01-15T17:00:00'),
    description: 'Worked on login feature',
    tags: ['frontend', 'auth'],
    createdAt: new Date('2024-01-15'),
  };

  it('should create a TimeEntry with tags', () => {
    const entry = new TimeEntry(validTimeEntryProps);
    expect(entry.tags).toContain('frontend');
    expect(entry.tags.length).toBe(2);
  });

  it('should calculate duration correctly', () => {
    const entry = new TimeEntry(validTimeEntryProps);
    const duration = entry.calculateDuration();
    expect(duration).toBe(8 * 60 * 60 * 1000); // 8 hours in ms
  });

  it('should add tag correctly', () => {
    const entry = new TimeEntry(validTimeEntryProps);
    entry.addTag('backend');
    expect(entry.tags).toContain('backend');
  });

  it('should remove tag correctly', () => {
    const entry = new TimeEntry(validTimeEntryProps);
    entry.removeTag('auth');
    expect(entry.tags).not.toContain('auth');
  });

  it('should handle empty tags array', () => {
    const entry = new TimeEntry({ ...validTimeEntryProps, tags: [] });
    expect(entry.tags).toEqual([]);
  });

  it('should throw on invalid time range', () => {
    expect(() => new TimeEntry({ ...validTimeEntryProps, endTime: new Date('2024-01-15T08:00:00') })).toThrow();
  });

  it('should serialize correctly', () => {
    const entry = new TimeEntry(validTimeEntryProps);
    const json = entry.toJSON();
    expect(json).toHaveProperty('tags');
  });
});