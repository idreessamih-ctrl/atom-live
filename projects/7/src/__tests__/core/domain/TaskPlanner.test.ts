import { TaskPlanner } from '../../../core/domain/TaskPlanner';

describe('TaskPlanner Domain Entity', () => {
  const validProps = {
    id: 'planner-1',
    projectId: 'proj-1',
    name: 'Sprint 1 Planning',
    description: 'Plan tasks for sprint 1',
    createdBy: 'user-1',
    guardianIds: ['guard-1', 'guard-2'],
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
  };

  it('should create a TaskPlanner instance with valid properties', () => {
    const planner = new TaskPlanner(validProps);
    expect(planner).toBeDefined();
    expect(planner.id).toBe('planner-1');
    expect(planner.guardianIds).toEqual(['guard-1', 'guard-2']);
  });

  it('should handle empty guardianIds array', () => {
    const props = { ...validProps, guardianIds: [] };
    const planner = new TaskPlanner(props);
    expect(planner.guardianIds).toEqual([]);
    expect(planner.guardianIds.length).toBe(0);
  });

  it('should throw for missing required fields', () => {
    expect(() => new TaskPlanner({ ...validProps, name: '' })).toThrow();
    expect(() => new TaskPlanner({ ...validProps, projectId: '' })).toThrow();
  });

  it('should map guardianIds correctly after update', () => {
    const planner = new TaskPlanner(validProps);
    planner.addGuardian('guard-3');
    expect(planner.guardianIds).toContain('guard-3');
    expect(planner.guardianIds.length).toBe(3);
  });

  it('should remove guardian from array correctly', () => {
    const planner = new TaskPlanner(validProps);
    planner.removeGuardian('guard-1');
    expect(planner.guardianIds).toEqual(['guard-2']);
  });

  it('should not duplicate guardianIds on add', () => {
    const planner = new TaskPlanner(validProps);
    planner.addGuardian('guard-1');
    expect(planner.guardianIds).toEqual(['guard-1', 'guard-2']);
  });

  it('should handle large number of guardianIds', () => {
    const manyGuardians = Array.from({ length: 100 }, (_, i) => `guard-${i}`);
    const props = { ...validProps, guardianIds: manyGuardians };
    const planner = new TaskPlanner(props);
    expect(planner.guardianIds.length).toBe(100);
  });

  it('should update name correctly', () => {
    const planner = new TaskPlanner(validProps);
    planner.updateName('Updated Sprint Planning');
    expect(planner.name).toBe('Updated Sprint Planning');
    expect(planner.updatedAt).toBeInstanceOf(Date);
  });

  it('should serialize to JSON correctly', () => {
    const planner = new TaskPlanner(validProps);
    const json = planner.toJSON();
    expect(json).toHaveProperty('id');
    expect(json).toHaveProperty('guardianIds');
    expect(json.guardianIds).toEqual(['guard-1', 'guard-2']);
  });
});