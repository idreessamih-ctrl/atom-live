import { describe, it, expect, vi } from 'vitest';
import { OrchestratorQueue } from '../lib/orchestrator-queue.ts';

describe('Orchestrator Queue High-Throughput task routing', () => {
  it('should connect to NATS successfully', async () => {
    const queue = new OrchestratorQueue();
    await expect(queue.connect()).resolves.toBeUndefined();
  });

  it('should enqueue agent tasks without error', async () => {
    const queue = new OrchestratorQueue();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    await expect(queue.enqueueAgentTask('task.agent', { id: 'task-1' })).resolves.toBeUndefined();
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });

  it('should register workers successfully', async () => {
    const queue = new OrchestratorQueue();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const callback = async () => {};
    await expect(queue.registerWorker('task.agent', callback)).resolves.toBeUndefined();
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });
});
