import { Attachment } from '../../../core/domain/Attachment';

describe('Attachment Domain Entity', () => {
  const validAttachmentProps = {
    id: 'att-1',
    taskId: 'task-1',
    fileName: 'document.pdf',
    fileUrl: 'https://storage.example.com/doc.pdf',
    fileSize: 1024,
    uploadedBy: 'user-1',
    tags: ['important', 'review'],
    uploadedAt: new Date('2024-01-15'),
  };

  it('should create an Attachment with tags', () => {
    const attachment = new Attachment(validAttachmentProps);
    expect(attachment.tags).toContain('important');
    expect(attachment.tags.length).toBe(2);
  });

  it('should add tag correctly', () => {
    const attachment = new Attachment(validAttachmentProps);
    attachment.addTag('final');
    expect(attachment.tags).toContain('final');
  });

  it('should remove tag correctly', () => {
    const attachment = new Attachment(validAttachmentProps);
    attachment.removeTag('review');
    expect(attachment.tags).not.toContain('review');
  });

  it('should handle empty tags array', () => {
    const attachment = new Attachment({ ...validAttachmentProps, tags: [] });
    expect(attachment.tags).toEqual([]);
  });

  it('should serialize correctly', () => {
    const attachment = new Attachment(validAttachmentProps);
    const json = attachment.toJSON();
    expect(json).toHaveProperty('tags');
  });
});