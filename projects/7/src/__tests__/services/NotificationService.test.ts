import { NotificationService } from '../../services/NotificationService';
import { Notification } from '../../core/domain/Notification';

describe('NotificationService', () => {
  let service: NotificationService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findByUserId: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    service = new NotificationService(mockRepository);
  });

  it('should create notification', async () => {
    const notifData = {
      userId: 'user-1',
      type: 'task_assigned' as const,
      message: 'You have been assigned to task-1',
      relatedEntityIds: ['task-1'],
    };
    const notif = new Notification({
      id: 'notif-1',
      ...notifData,
      read: false,
      createdAt: new Date(),
    });
    mockRepository.save.mockResolvedValue(notif);
    const result = await service.createNotification(notifData);
    expect(result.message).toBe('You have been assigned to task-1');
  });

  it('should mark notification as read', async () => {
    const notif = new Notification({
      id: 'notif-1',
      userId: 'user-1',
      type: 'task_assigned',
      message: 'Test',
      relatedEntityIds: [],
      read: false,
      createdAt: new Date(),
    });
    mockRepository.findById.mockResolvedValue(notif);
    mockRepository.update.mockResolvedValue(notif);
    const result = await service.markAsRead('notif-1');
    expect(result.read).toBe(true);
  });

  it('should get unread notifications for user', async () => {
    const notifs = [
      new Notification({ id: 'notif-1', userId: 'user-1', type: 'task_assigned', message: 'Test', relatedEntityIds: [], read: false, createdAt: new Date() }),
      new Notification({ id: 'notif-2', userId: 'user-1', type: 'task_assigned', message: 'Test 2', relatedEntityIds: [], read: true, createdAt: new Date() }),
    ];
    mockRepository.findByUserId.mockResolvedValue(notifs);
    const result = await service.getUnreadNotifications('user-1');
    expect(result.length).toBe(1);
  });

  it('should delete notification', async () => {
    mockRepository.delete.mockResolvedValue(true);
    const result = await service.deleteNotification('notif-1');
    expect(result).toBe(true);
  });
});