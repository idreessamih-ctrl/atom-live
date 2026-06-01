import { describe, it, expect, vi } from 'vitest';
import { VsockProxyDaemon } from '../lib/vsock-proxy.ts';
import * as net from 'net';

vi.mock('net', () => {
  const mockServer = {
    listen: vi.fn(),
    on: vi.fn()
  };
  return {
    createServer: vi.fn(() => mockServer)
  };
});

describe('virtio-vsock Proxy Daemon', () => {
  it('should instantiate and listen successfully', () => {
    const daemon = new VsockProxyDaemon();
    expect(daemon).toBeDefined();
    
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    daemon.listen(8080);
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });
});
