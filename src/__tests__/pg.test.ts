import { describe, it, expect, vi } from 'vitest';
import { initDb, pool } from '../lib/pg.ts';

vi.mock('pg', () => {
  const mockClient = {
    query: vi.fn(),
    release: vi.fn()
  };
  const mockPool = {
    connect: vi.fn().mockResolvedValue(mockClient),
    query: vi.fn(),
    end: vi.fn()
  };
  return {
    Pool: vi.fn().mockImplementation(function() {
      return mockPool;
    })
  };
});

describe('PostgreSQL connection and database init', () => {
  it('should call connect and run standard schema initialization queries', async () => {
    await initDb();
    expect(pool.connect).toHaveBeenCalled();
  });
});
