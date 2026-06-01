import { TaskPlannerController } from '../../controllers/TaskPlannerController';
import { Request, Response } from 'express';

describe('TaskPlannerController', () => {
  let controller: TaskPlannerController;
  let mockService: any;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;

  beforeEach(() => {
    mockService = {
      createPlanner: jest.fn(),
      getPlanner: jest.fn(),
      listPlanners: jest.fn(),
      updateGuardians: jest.fn(),
      deletePlanner: jest.fn(),
    };
    controller = new TaskPlannerController(mockService);
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
  });

  it('should create planner', async () => {
    mockReq = { body: { projectId: 'proj-1', name: 'Sprint 1', createdBy: 'user-1' } };
    mockService.createPlanner.mockResolvedValue({ id: 'planner-1', name: 'Sprint 1' });
    await controller.create(mockReq as Request, mockRes as Response);
    expect(mockRes.status).toHaveBeenCalledWith(201);
    expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ id: 'planner-1' }));
  });

  it('should get planner by id', async () => {
    mockReq = { params: { id: 'planner-1' } };
    mockService.getPlanner.mockResolvedValue({ id: 'planner-1', name: 'Test' });
    await controller.getById(mockReq as Request, mockRes as Response);
    expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ id: 'planner-1' }));
  });

  it('should return 404 when planner not found', async () => {
    mockReq = { params: { id: 'non-existent' } };
    mockService.getPlanner.mockRejectedValue(new Error('Not found'));
    await controller.getById(mockReq as Request, mockRes as Response);
    expect(mockRes.status).toHaveBeenCalledWith(404);
  });

  it('should update guardians', async () => {
    mockReq = { params: { id: 'planner-1' }, body: { guardianIds: ['guard-1', 'guard-2'] } };
    mockService.updateGuardians.mockResolvedValue({ id: 'planner-1', guardianIds: ['guard-1', 'guard-2'] });
    await controller.updateGuardians(mockReq as Request, mockRes as Response);
    expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ guardianIds: ['guard-1', 'guard-2'] }));
  });

  it('should delete planner', async () => {
    mockReq = { params: { id: 'planner-1' } };
    mockService.deletePlanner.mockResolvedValue(true);
    await controller.delete(mockReq as Request, mockRes as Response);
    expect(mockRes.status).toHaveBeenCalledWith(204);
  });

  it('should list planners for project', async () => {
    mockReq = { query: { projectId: 'proj-1' } };
    mockService.listPlanners.mockResolvedValue([{ id: 'planner-1' }]);
    await controller.list(mockReq as Request, mockRes as Response);
    expect(mockRes.json).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'planner-1' })]));
  });
});