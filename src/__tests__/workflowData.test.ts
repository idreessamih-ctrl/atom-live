import { describe, it, expect } from 'vitest';
import { WORKFLOW_PHASES } from '../lib/workflowData.ts';

describe('Workflow Pipeline Metadata', () => {
  it('should define exactly 12 phases', () => {
    expect(WORKFLOW_PHASES).toHaveLength(12);
  });

  it('should have a color, icon, name, specialty, and rigorous objective for each phase', () => {
    for (const phase of WORKFLOW_PHASES) {
      expect(phase.num).toBeGreaterThanOrEqual(1);
      expect(phase.num).toBeLessThanOrEqual(12);
      expect(phase.name).toBeTypeOf('string');
      expect(phase.specialty).toBeTypeOf('string');
      expect(phase.objective).toBeTypeOf('string');
      expect(phase.icon).toBeTypeOf('string');
      expect(phase.color).toBeTypeOf('string');
      
      // Verify prompt hardening (Phase objectives must explicitly state quality gates and output formats)
      expect(phase.objective).toContain('QUALITY GATES');
      expect(phase.objective).toContain('OUTPUT FORMAT');
    }
  });
});
