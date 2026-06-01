import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getArcadeDriver, closeArcadeDriver, runCypher } from '../lib/arcadedb.ts';
import neo4j from 'neo4j-driver';

vi.mock('neo4j-driver', () => {
  const mockSession = {
    run: vi.fn().mockResolvedValue({
      records: [{ toObject: () => ({ name: 'TestNode' }) }]
    }),
    close: vi.fn().mockResolvedValue(undefined)
  };
  const mockDriver = {
    session: vi.fn(() => mockSession),
    close: vi.fn()
  };
  return {
    default: {
      driver: vi.fn(() => mockDriver),
      auth: {
        basic: vi.fn()
      }
    }
  };
});

describe('ArcadeDB Integration', () => {
  beforeEach(() => {
    closeArcadeDriver();
    vi.clearAllMocks();
  });

  it('should initialize and return neo4j driver', () => {
    const driver = getArcadeDriver();
    expect(driver).toBeDefined();
    expect(neo4j.driver).toHaveBeenCalled();
  });

  it('should execute cypher queries via session', async () => {
    const res = await runCypher('MATCH (n) RETURN n LIMIT 1');
    expect(res).toBeDefined();
    expect(res[0]).toEqual({ name: 'TestNode' });
  });

  it('should close driver on closeArcadeDriver', () => {
    const driver = getArcadeDriver();
    closeArcadeDriver();
    expect(driver.close).toHaveBeenCalled();
  });
});
