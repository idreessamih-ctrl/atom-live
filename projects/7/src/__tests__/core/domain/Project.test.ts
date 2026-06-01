import { Project } from '../../../core/domain/Project';

describe('Project Domain Entity', () => {
  const validProjectProps = {
    id: 'proj-1',
    name: 'Task Planner API',
    description: 'A project management tool',
    ownerId: 'user-1',
    teamMemberIds: ['user-1', 'user-2'],
    status: 'active' as const,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
  };

  it('should create a Project with team members', () => {
    const project = new Project(validProjectProps);
    expect(project.teamMemberIds).toContain('user-1');
    expect(project.teamMemberIds.length).toBe(2);
  });

  it('should add team member correctly', () => {
    const project = new Project(validProjectProps);
    project.addTeamMember('user-3');
    expect(project.teamMemberIds).toContain('user-3');
    expect(project.teamMemberIds.length).toBe(3);
  });

  it('should remove team member correctly', () => {
    const project = new Project(validProjectProps);
    project.removeTeamMember('user-2');
    expect(project.teamMemberIds).not.toContain('user-2');
  });

  it('should not allow removing owner', () => {
    const project = new Project(validProjectProps);
    expect(() => project.removeTeamMember('user-1')).toThrow();
  });

  it('should handle empty team', () => {
    const project = new Project({ ...validProjectProps, teamMemberIds: ['user-1'] });
    expect(project.teamMemberIds).toEqual(['user-1']);
  });

  it('should archive project correctly', () => {
    const project = new Project(validProjectProps);
    project.archive();
    expect(project.status).toBe('archived');
  });

  it('should throw on archiving already archived project', () => {
    const project = new Project(validProjectProps);
    project.archive();
    expect(() => project.archive()).toThrow();
  });

  it('should update project name', () => {
    const project = new Project(validProjectProps);
    project.updateName('New Name');
    expect(project.name).toBe('New Name');
  });
});