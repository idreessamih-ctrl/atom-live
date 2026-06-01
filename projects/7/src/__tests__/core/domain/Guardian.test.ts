import { Guardian } from '../../../core/domain/Guardian';

describe('Guardian Domain Entity', () => {
  const validGuardianProps = {
    id: 'guard-1',
    name: 'Project Lead',
    email: 'lead@example.com',
    role: 'lead' as const,
    permissions: ['read', 'write', 'delete'],
    assignedPlannerIds: ['planner-1', 'planner-2'],
    createdAt: new Date('2024-01-01'),
  };

  it('should create a Guardian with permissions', () => {
    const guardian = new Guardian(validGuardianProps);
    expect(guardian.permissions).toContain('write');
    expect(guardian.permissions.length).toBe(3);
  });

  it('should add permission correctly', () => {
    const guardian = new Guardian(validGuardianProps);
    guardian.addPermission('admin');
    expect(guardian.permissions).toContain('admin');
    expect(guardian.permissions.length).toBe(4);
  });

  it('should remove permission correctly', () => {
    const guardian = new Guardian(validGuardianProps);
    guardian.removePermission('delete');
    expect(guardian.permissions).not.toContain('delete');
  });

  it('should handle empty permissions array', () => {
    const guardian = new Guardian({ ...validGuardianProps, permissions: [] });
    expect(guardian.permissions).toEqual([]);
  });

  it('should assign planner correctly', () => {
    const guardian = new Guardian(validGuardianProps);
    guardian.assignToPlanner('planner-3');
    expect(guardian.assignedPlannerIds).toContain('planner-3');
  });

  it('should remove planner assignment correctly', () => {
    const guardian = new Guardian(validGuardianProps);
    guardian.removeFromPlanner('planner-1');
    expect(guardian.assignedPlannerIds).not.toContain('planner-1');
  });

  it('should handle large permissions array', () => {
    const manyPerms = Array.from({ length: 20 }, (_, i) => `perm-${i}`);
    const guardian = new Guardian({ ...validGuardianProps, permissions: manyPerms });
    expect(guardian.permissions.length).toBe(20);
  });
});