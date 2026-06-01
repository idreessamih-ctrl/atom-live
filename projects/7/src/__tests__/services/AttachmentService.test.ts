import { AttachmentService } from '../../services/AttachmentService';
import { Attachment } from '../../core/domain/Attachment';

describe('AttachmentService', () => {
  let service: AttachmentService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByTaskId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new AttachmentService(mockRepository);
  });

  it('should create attachment', async () => {
    const attData = {
      taskId: 'task-1',
      fileName: 'doc.pdf',
      fileUrl: 'https://storage.example.com/doc.pdf',
      fileSize: 1024,
      uploadedBy: 'user-1',
    };
    const attachment = new Attachment({
      id: 'att-1',
      ...attData,
      tags: [],
      uploadedAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(attachment);
    const result = await service.createAttachment(attData);
    expect(result.fileName).toBe('doc.pdf');
  });

  it('should add tag to attachment', async () => {
    const attachment = new Attachment({
      id: 'att-1',
      taskId: 'task-1',
      fileName: 'doc.pdf',
      fileUrl: 'https://example.com/doc.pdf',
      fileSize: 1024,
      uploadedBy: 'user-1',
      tags: [],
      uploadedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(attachment);
    mockRepository.update.mockResolvedValue(attachment);
    const result = await service.addTag('att-1', 'important');
    expect(result.tags).toContain('important');
  });

  it('should remove tag from attachment', async () => {
    const attachment = new Attachment({
      id: 'att-1',
      taskId: 'task-1',
      fileName: 'doc.pdf',
      fileUrl: 'https://example.com/doc.pdf',
      fileSize: 1024,
      uploadedBy: 'user-1',
      tags: ['important'],
      uploadedAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(attachment);
    mockRepository.update.mockResolvedValue(attachment);
    const result = await service.removeTag('att-1', 'important');
    expect(result.tags).not.toContain('important');
  });

  it('should get attachments by task', async () => {
    const attachments = [
      new Attachment({ id: 'att-1', taskId: 'task-1', fileName: 'doc.pdf', fileUrl: 'https://example.com/doc.pdf', fileSize: 1024, uploadedBy: 'user-1', tags: [], uploadedAt: new Date() }),
    ];
    mockRepository.findByTaskId.mockResolvedValue(attachments);
    const result = await service.getAttachmentsByTask('task-1');
    expect(result.length).toBe(1);
  });
});