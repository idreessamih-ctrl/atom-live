import { describe, it, expect } from 'vitest';
import { provisionMicroVM, executeInMicroVM, destroyMicroVM } from '../lib/flintlock.ts';

describe('Flintlock MicroVM Orchestrator', () => {
  it('should successfully provision a microVM', async () => {
    const config = {
      id: 'vm-test',
      vcpu: 2,
      memoryMb: 512,
      imageRootfs: 'docker://alpine:latest'
    };
    const res = await provisionMicroVM(config);
    expect(res).toBe(true);
  });

  it('should provision microVM via PMEM snapshot if specified', async () => {
    const config = {
      id: 'vm-snapshot',
      vcpu: 4,
      memoryMb: 1024,
      imageRootfs: 'docker://alpine:latest',
      snapshotPath: '/opt/snapshots/alpine.snapshot',
      usePmem: true
    };
    const res = await provisionMicroVM(config);
    expect(res).toBe(true);
  });

  it('should execute commands inside microVM', async () => {
    const out = await executeInMicroVM('vm-test', 'ls', ['-la']);
    expect(out).toContain('[MicroVM Output]');
  });

  it('should destroy microVM without throwing', async () => {
    await expect(destroyMicroVM('vm-test')).resolves.toBeUndefined();
  });
});
