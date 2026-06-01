import { Notification } from '../../../core/domain/Notification';

describe('Notification Domain Entity', () => {
  const validNotificationProps = {
    id: 'notif-1',
    userId: 'user-1',
    type: 'task_assigned' as const,
    message: 'You have been assigned to task-1',
    relatedEntityIds: ['task-1'],
    read: false,
    createdAt: new Date('2024-01-15'),
  };

  it('should create a Notification with entity IDs', () => {
    const notif = new Notification(validNotificationProps);
    expect(notif.relatedEntityIds).toContain('task-1');
    expect(notif.relatedEntityIds.length).toBe(1);
  });

  it('should mark as read', () => {
    const notif = new Notification(validNotificationProps);
    notif.markAsRead();
    expect(notif.read).toBe(true);
  });

  it('should handle multiple entity IDs', () => {
    const notif = new Notification({ ...validNotificationProps, relatedEntityIds: ['task-1', 'task-2', 'task-3'] });
    expect(notif.relatedEntityIds.length).toBe(3);
  });

  it('should handle empty entity IDs', () => {
    const notif = new Notification({ ...validNotificationProps, relatedEntityIds: [] });
    expect(notif.relatedEntityIds).toEqual([]);
  });

  it('should serialize correctly', () => {
    const notif = new Notification(validNotificationProps);
    const json = notif.toJSON();
    expect(json).toHaveProperty('relatedEntityIds');
  });
});