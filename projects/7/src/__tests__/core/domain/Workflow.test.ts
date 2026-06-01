import { Workflow } from '../../../core/domain/Workflow';

describe('Workflow Domain Entity', () => {
  const validWorkflowProps = {
    id: 'wf-1',
    projectId: 'proj-1',
    name: 'Default Workflow',
    stages: ['todo', 'in_progress', 'review', 'done'],
    currentStage: 'todo' as const,
    createdAt: new Date('2024-01-01'),
  };

  it('should create a Workflow with stages', () => {
    const workflow = new Workflow(validWorkflowProps);
    expect(workflow.stages).toContain('review');
    expect(workflow.stages.length).toBe(4);
  });

  it('should advance stage correctly', () => {
    const workflow = new Workflow(validWorkflowProps);
    workflow.advance();
    expect(workflow.currentStage).toBe('in_progress');
  });

  it('should not advance beyond last stage', () => {
    const workflow = new Workflow({ ...validWorkflowProps, currentStage: 'done' });
    expect(() => workflow.advance()).toThrow();
  });

  it('should revert stage correctly', () => {
    const workflow = new Workflow({ ...validWorkflowProps, currentStage: 'review' });
    workflow.revert();
    expect(workflow.currentStage).toBe('in_progress');
  });

  it('should not revert before first stage', () => {
    const workflow = new Workflow(validWorkflowProps);
    expect(() => workflow.revert()).toThrow();
  });

  it('should handle single stage workflow', () => {
    const workflow = new Workflow({ ...validWorkflowProps, stages: ['done'] });
    expect(workflow.stages.length).toBe(1);
  });

  it('should add stage correctly', () => {
    const workflow = new Workflow(validWorkflowProps);
    workflow.addStage('deployed');
    expect(workflow.stages).toContain('deployed');
  });

  it('should remove stage correctly', () => {
    const workflow = new Workflow(validWorkflowProps);
    workflow.removeStage('review');
    expect(workflow.stages).not.toContain('review');
  });
});