import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getWorkflowState, resumeWorkflowsOnStartup, saveState } from '../lib/pipeline.ts';
import fs from 'fs';

vi.mock('../lib/pg.ts', () => {
  return {
    pool: {
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 })
    }
  };
});

describe('Pipeline Workflow Engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should get current workflow state correctly', () => {
    const state = getWorkflowState();
    expect(state).toHaveProperty('mockWorkflows');
    expect(state).toHaveProperty('mockPhases');
    expect(Array.isArray(state.mockWorkflows)).toBe(true);
    expect(Array.isArray(state.mockPhases)).toBe(true);
  });

  it('should resume workflows on startup without throwing', async () => {
    await expect(resumeWorkflowsOnStartup()).resolves.not.toThrow();
  });

  it('should write atomic state files successfully', () => {
    const writeSpy = vi.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
    const renameSpy = vi.spyOn(fs, 'renameSync').mockImplementation(() => {});
    
    saveState();
    expect(writeSpy).toHaveBeenCalled();
    expect(renameSpy).toHaveBeenCalled();
    
    writeSpy.mockRestore();
    renameSpy.mockRestore();
  });
});
