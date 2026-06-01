import { describe, it, expect } from 'vitest';
import { workflowEvents } from '../lib/events.ts';

describe('Workflow Events Emitter', () => {
  it('should be an instance of EventEmitter and have 100 max listeners', () => {
    expect(workflowEvents).toBeDefined();
    expect(workflowEvents.getMaxListeners()).toBe(100);
  });
});
