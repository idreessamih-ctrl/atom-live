import { TaskPlanner } from '../../domain/TaskPlanner';

describe('TaskPlanner Domain Entity', () => {
  const validProps = {
    id: 'planner-1',
    name: 'Sprint Planning',
    description: 'Plan the next sprint tasks',
    guardianIds: ['guardian-1', 'guardian-2'],
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-01-15'),
    status: 'active' as const,
    priority: 'high' as const,
    tags: ['sprint', 'planning'],
    createdBy: 'user-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it('should create a TaskPlanner with valid properties', () => {
    const planner = new TaskPlanner(validProps);
    expect(planner.id).toBe('planner-1');
    expect(planner.name).toBe('Sprint Planning');
    expect(planner.guardianIds).toEqual(['guardian-1', 'guardian-2']);
  });

  it('should handle empty guardianIds array', () => {
    const props = { ...validProps, guardianIds: [] };
    const planner = new TaskPlanner(props);
    expect(planner.guardianIds).toEqual([]);
    expect(planner.guardianIds.length).toBe(0);
  });

  it('should map guardianIds correctly when provided as undefined', () => {
    const props = { ...validProps, guardianIds: undefined as unknown as string[] };
    const planner = new TaskPlanner(props);
    expect(planner.guardianIds).toBeDefined();
    expect(Array.isArray(planner.guardianIds)).toBe(true);
  });

  it('should throw error when name is empty', () => {
    expect(() => new TaskPlanner({ ...validProps, name: '' })).toThrow('Name is required');
  });

  it('should throw error when startDate is after endDate', () => {
    expect(
      () => new TaskPlanner({ ...validProps, startDate: new Date('2024-02-01'), endDate: new Date('2024-01-01') })
    ).toThrow('Start date must be before end date');
  });

  it('should set default status if not provided', () => {
    const { status, ...rest } = validProps;
    const planner = new TaskPlanner(rest);
    expect(planner.status).toBe('draft');
  });

  it('should set default priority if not provided', () => {
    const { priority, ...rest } = validProps;
    const planner = new TaskPlanner(rest);
    expect(planner.priority).toBe('medium');
  });

  it('should set default tags if not provided', () => {
    const { tags, ...rest } = validProps;
    const planner = new TaskPlanner(rest);
    expect(planner.tags).toEqual([]);
  });

  it('should update name correctly', () => {
    const planner = new TaskPlanner(validProps);
    planner.updateName('Updated Sprint Planning');
    expect(planner.name).toBe('Updated Sprint Planning');
  });

  it('should add guardian to guardianIds', () => {
    const planner = new TaskPlanner(validProps);
    planner.addGuardian('guardian-3');
    expect(planner.guardianIds).toContain('guardian-3');
    expect(planner.guardianIds.length).toBe(3);
  });

  it('should not add duplicate guardian to guardianIds', () => {
    const planner = new TaskPlanner(validProps);
    planner.addGuardian('guardian-1');
    expect(planner.guardianIds.filter(g => g === 'guardian-1').length).toBe(1);
  });

  it('should remove guardian from guardianIds', () => {
    const planner = new TaskPlanner(validProps);
    planner.removeGuardian('guardian-1');
    expect(planner.guardianIds).not.toContain('guardian-1');
    expect(planner.guardianIds.length).toBe(1);
  });

  it('should handle removing non-existent guardian', () => {
    const planner = new TaskPlanner(validProps);
    planner.removeGuardian('non-existent');
    expect(planner.guardianIds.length).toBe(2);
  });

  it('should update status correctly', () => {
    const planner = new TaskPlanner(validProps);
    planner.updateStatus('completed');
    expect(planner.status).toBe('completed');
  });

  it('should throw error for invalid status', () => {
    const planner = new TaskPlanner(validProps);
    expect(() => planner.updateStatus('invalid' as any)).toThrow('Invalid status');
  });

  it('should update priority correctly', () => {
    const planner = new TaskPlanner(validProps);
    planner.updatePriority('low');
    expect(planner.priority).toBe('low');
  });

  it('should throw error for invalid priority', () => {
    const planner = new TaskPlanner(validProps);
    expect(() => planner.updatePriority('critical' as any)).toThrow('Invalid priority');
  });

  it('should add tag to tags array', () => {
    const planner = new TaskPlanner(validProps);
    planner.addTag('urgent');
    expect(planner.tags).toContain('urgent');
    expect(planner.tags.length).toBe(3);
  });

  it('should not add duplicate tag', () => {
    const planner = new TaskPlanner(validProps);
    planner.addTag('sprint');
    expect(planner.tags.filter(t => t === 'sprint').length).toBe(1);
  });

  it('should remove tag from tags array', () => {
    const planner = new TaskPlanner(validProps);
    planner.removeTag('sprint');
    expect(planner.tags).not.toContain('sprint');
    expect(planner.tags.length).toBe(1);
  });

  it('should check if task planner is overdue', () => {
    const pastDate = new Date('2023-01-01');
    const planner = new TaskPlanner({ ...validProps, endDate: pastDate });
    expect(planner.isOverdue()).toBe(true);
  });

  it('should check if task planner is not overdue', () => {
    const futureDate = new Date('2025-12-31');
    const planner = new TaskPlanner({ ...validProps, endDate: futureDate });
    expect(planner.isOverdue()).toBe(false);
  });

  it('should calculate duration in days', () => {
    const planner = new TaskPlanner(validProps);
    const duration = planner.getDurationInDays();
    expect(duration).toBe(14);
  });

  it('should handle zero duration', () => {
    const sameDate = new Date('2024-01-01');
    const planner = new TaskPlanner({ ...validProps, startDate: sameDate, endDate: sameDate });
    expect(planner.getDurationInDays()).toBe(0);
  });

  it('should toJSON return correct structure', () => {
    const planner = new TaskPlanner(validProps);
    const json = planner.toJSON();
    expect(json).toHaveProperty('id');
    expect(json).toHaveProperty('name');
    expect(json).toHaveProperty('guardianIds');
    expect(json.guardianIds).toEqual(['guardian-1', 'guardian-2']);
    expect(json).not.toHaveProperty('createdAt');
  });

  it('should clone the planner correctly', () => {
    const planner = new TaskPlanner(validProps);
    const clone = planner.clone();
    expect(clone.id).not.toBe(planner.id);
    expect(clone.name).toBe(planner.name);
    expect(clone.guardianIds).toEqual(planner.guardianIds);
    expect(clone.guardianIds).not.toBe(planner.guardianIds);
  });

  it('should validate that guardianIds contains only strings', () => {
    const invalidGuardians = [123, true] as unknown as string[];
    const props = { ...validProps, guardianIds: invalidGuardians };
    expect(() => new TaskPlanner(props)).toThrow('Guardian IDs must be strings');
  });

  it('should handle large guardianIds array', () => {
    const largeGuardianIds = Array.from({ length: 100 }, (_, i) => `guardian-${i}`);
    const props = { ...validProps, guardianIds: largeGuardianIds };
    const planner = new TaskPlanner(props);
    expect(planner.guardianIds.length).toBe(100);
  });

  it('should return correct status label', () => {
    const planner = new TaskPlanner(validProps);
    expect(planner.getStatusLabel()).toBe('Active');
  });

  it('should return correct priority label', () => {
    const planner = new TaskPlanner(validProps);
    expect(planner.getPriorityLabel()).toBe('High');
  });

  it('should check if planner has specific tag', () => {
    const planner = new TaskPlanner(validProps);
    expect(planner.hasTag('sprint')).toBe(true);
    expect(planner.hasTag('nonexistent')).toBe(false);
  });
});