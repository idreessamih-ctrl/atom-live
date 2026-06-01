import { describe, it, expect, vi } from 'vitest';

describe('Workflow Concurrency Locking', () => {
  it('should prevent concurrent execution of the same workflow ID', async () => {
    const runningMockWorkflows = new Set<number>();
    
    const tryRunWorkflow = async (id: number, executionSpy: () => Promise<void>): Promise<boolean> => {
      if (runningMockWorkflows.has(id)) {
        console.warn(`[Pipeline Concurrency] Blocked overlapping execution of workflow ${id}.`);
        return false;
      }
      runningMockWorkflows.add(id);
      try {
        await executionSpy();
        return true;
      } finally {
        runningMockWorkflows.delete(id);
      }
    };

    const taskSpy = vi.fn().mockImplementation(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const trigger1 = tryRunWorkflow(1, taskSpy);
    const trigger2 = tryRunWorkflow(1, taskSpy); // parallel execution of the same ID

    const results = await Promise.all([trigger1, trigger2]);
    
    expect(results[0]).toBe(true);
    expect(results[1]).toBe(false); // Second trigger was blocked by active lock!
    expect(taskSpy).toHaveBeenCalledTimes(1);
  });
});
