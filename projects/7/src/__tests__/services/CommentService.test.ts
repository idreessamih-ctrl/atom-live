import { CommentService } from '../../services/CommentService';
import { Comment } from '../../core/domain/Comment';

describe('CommentService', () => {
  let service: CommentService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByTaskId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new CommentService(mockRepository);
  });

  it('should create comment', async () => {
    const commentData = {
      taskId: 'task-1',
      authorId: 'user-1',
      content: 'This is a comment',
    };
    const comment = new Comment({
      id: 'comment-1',
      ...commentData,
      mentions: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(comment);
    const result = await service.createComment(commentData);
    expect(result.content).toBe('This is a comment');
  });

  it('should add mention to comment', async () => {
    const comment = new Comment({
      id: 'comment-1',
      taskId: 'task-1',
      authorId: 'user-1',
      content: 'Test',
      mentions: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(comment);
    mockRepository.update.mockResolvedValue(comment);
    const result = await service.addMention('comment-1', 'user-2');
    expect(result.mentions).toContain('user-2');
  });

  it('should remove mention from comment', async () => {
    const comment = new Comment({
      id: 'comment-1',
      taskId: 'task-1',
      authorId: 'user-1',
      content: 'Test',
      mentions: ['user-2'],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(comment);
    mockRepository.update.mockResolvedValue(comment);
    const result = await service.removeMention('comment-1', 'user-2');
    expect(result.mentions).not.toContain('user-2');
  });

  it('should get comments by task', async () => {
    const comments = [
      new Comment({ id: 'comment-1', taskId: 'task-1', authorId: 'user-1', content: 'Test', mentions: [], createdAt: new Date(), updatedAt: new Date() }),
    ];
    mockRepository.findByTaskId.mockResolvedValue(comments);
    const result = await service.getCommentsByTask('task-1');
    expect(result.length).toBe(1);
  });
});