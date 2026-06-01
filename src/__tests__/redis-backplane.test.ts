import { describe, it, expect, vi } from 'vitest';
import { RedisRoutingBackplane } from '../lib/redis-backplane.ts';

describe('Redis Routing Backplane', () => {
  it('should initialize successfully', () => {
    const backplane = new RedisRoutingBackplane();
    expect(() => backplane.init()).not.toThrow();
  });

  it('should deterministically assign owners for documents', async () => {
    const backplane = new RedisRoutingBackplane();
    const owner1 = await backplane.getOwnerForDocument('doc-a');
    const owner2 = await backplane.getOwnerForDocument('doc-a');
    
    expect(owner1).toBe(owner2);
    expect(owner1.startsWith('server-pool-')).toBe(true);
  });

  it('should broadcast awareness presence without failing', async () => {
    const backplane = new RedisRoutingBackplane();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    
    await expect(backplane.broadcastAwareness('doc-a', 'user-1', { line: 10, ch: 2 })).resolves.toBeUndefined();
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });
});
