import { ProjectService } from '../../services/ProjectService';
import { Project } from '../../core/domain/Project';

describe('ProjectService', () => {
  let service: ProjectService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findAll: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new ProjectService(mockRepository);
  });

  it('should create project', async () => {
    const projectData = {
      name: 'Task Planner API',
      description: 'A project management tool',
      ownerId: 'user-1',
    };
    const project = new Project({
      id: 'proj-1',
      ...projectData,
      teamMemberIds: ['user-1'],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(project);
    const result = await service.createProject(projectData);
    expect(result.name).toBe('Task Planner API');
  });

  it('should add team member', async () => {
    const project = new Project({
      id: 'proj-1',
      name: 'Project',
      description: '',
      ownerId: 'user-1',
      teamMemberIds: ['user-1'],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(project);
    mockRepository.update.mockResolvedValue(project);
    const result = await service.addTeamMember('proj-1', 'user-2');
    expect(result.teamMemberIds).toContain('user-2');
  });

  it('should remove team member', async () => {
    const project = new Project({
      id: 'proj-1',
      name: 'Project',
      description: '',
      ownerId: 'user-1',
      teamMemberIds: ['user-1', 'user-2'],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(project);
    mockRepository.update.mockResolvedValue(project);
    const result = await service.removeTeamMember('proj-1', 'user-2');
    expect(result.teamMemberIds).not.toContain('user-2');
  });

  it('should archive project', async () => {
    const project = new Project({
      id: 'proj-1',
      name: 'Project',
      description: '',
      ownerId: 'user-1',
      teamMemberIds: ['user-1'],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(project);
    mockRepository.update.mockResolvedValue(project);
    const result = await service.archiveProject('proj-1');
    expect(result.status).toBe('archived');
  });

  it('should list all projects for user', async () => {
    const projects = [
      new Project({ id: 'proj-1', name: 'P1', description: '', ownerId: 'user-1', teamMemberIds: ['user-1'], status: 'active', createdAt: new Date(), updatedAt: new Date() }),
    ];
    mockRepository.findAll.mockResolvedValue(projects);
    const result = await service.listProjects('user-1');
    expect(result.length).toBe(1);
  });
});