import { Comment } from '../../../core/domain/Comment';

describe('Comment Domain Entity', () => {
  const validCommentProps = {
    id: 'comment-1',
    taskId: 'task-1',
    authorId: 'user-1',
    content: 'This task needs more details',
    mentions: ['user-2', 'user-3'],
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
  };

  it('should create a Comment with mentions', () => {
    const comment = new Comment(validCommentProps);
    expect(comment.mentions).toContain('user-2');
    expect(comment.mentions.length).toBe(2);
  });

  it('should add mention correctly', () => {
    const comment = new Comment(validCommentProps);
    comment.addMention('user-4');
    expect(comment.mentions).toContain('user-4');
  });

  it('should remove mention correctly', () => {
    const comment = new Comment(validCommentProps);
    comment.removeMention('user-2');
    expect(comment.mentions).not.toContain('user-2');
  });

  it('should handle empty mentions array', () => {
    const comment = new Comment({ ...validCommentProps, mentions: [] });
    expect(comment.mentions).toEqual([]);
  });

  it('should update content correctly', () => {
    const comment = new Comment(validCommentProps);
    comment.updateContent('Updated content');
    expect(comment.content).toBe('Updated content');
  });

  it('should serialize correctly', () => {
    const comment = new Comment(validCommentProps);
    const json = comment.toJSON();
    expect(json).toHaveProperty('mentions');
  });
});