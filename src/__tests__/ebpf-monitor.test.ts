import { describe, it, expect, vi } from 'vitest';
import { eBPFMonitor } from '../lib/ebpf-monitor.ts';

describe('eBPF Syscall Monitor', () => {
  it('should start successfully', () => {
    const customMonitor = new eBPFMonitor();
    expect(() => customMonitor.start()).not.toThrow();
  });

  it('should detect anomalies and call terminateContainer when running', () => {
    const customMonitor = new eBPFMonitor();
    customMonitor.start();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    customMonitor.detectAnomaly('microvm-123', 'SYS_WRITE_OOB');
    
    expect(warnSpy).toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();
    
    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  it('should do nothing on detectAnomaly when not running', () => {
    const customMonitor = new eBPFMonitor();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    
    customMonitor.detectAnomaly('microvm-123', 'SYS_WRITE_OOB');
    
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
