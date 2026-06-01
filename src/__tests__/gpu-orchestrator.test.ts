import { describe, it, expect, vi } from 'vitest';
import { GPUOrchestrator } from '../lib/gpu-orchestrator.ts';

describe('GPU Lifecycle Orchestrator', () => {
  it('should successfully spin up a gpu instance', async () => {
    const inst = await GPUOrchestrator.spinUpInstance('tensordock', 'rtx_4090');
    expect(inst).toBeDefined();
    expect(inst.status).toBe('ready');
    expect(inst.hourlyRate).toBe(0.35);
    expect(inst.instanceId.startsWith('td-inst-')).toBe(true);
  });

  it('should successfully spin down a gpu instance', async () => {
    const inst = await GPUOrchestrator.spinUpInstance('runpod', 'rtx_4090');
    expect(inst.status).toBe('ready');
    const success = await GPUOrchestrator.spinDownInstance(inst.instanceId);
    expect(success).toBe(true);
  });

  it('should auto-manage lifecycle via executeThrowawayTask', async () => {
    const taskSpy = vi.fn().mockResolvedValue('output-data');
    const res = await GPUOrchestrator.executeThrowawayTask('rtx_4090', taskSpy);
    expect(res).toBe('output-data');
    expect(taskSpy).toHaveBeenCalled();
  });
});
