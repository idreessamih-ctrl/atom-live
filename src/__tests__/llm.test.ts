import { describe, it, expect, vi } from 'vitest';
import { askAI } from '../lib/llm.ts';

describe('LLM askAI client wrapper', () => {
  it('should return cached response if prompt hash matches', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: 'LLM Response' } }],
      message: { content: 'LLM Response' }
    })));

    const res1 = await askAI('Test prompt', 'http://localhost/v1', 'key', 'llama3');
    const res2 = await askAI('Test prompt', 'http://localhost/v1', 'key', 'llama3');
    
    expect(res1).toBe(res2);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it('should intercept and append warning flags on placeholder presence', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: 'My code has a TODO placeholder' } }],
      message: { content: 'My code has a TODO placeholder' }
    })));

    const res = await askAI('Placeholder test prompt', 'http://localhost/v1', 'key', 'llama3');
    expect(res).toContain('WARNING: Placeholder content detected');
    fetchSpy.mockRestore();
  });

  it('should intercept and prepend blocked warning on destructive SQL presence', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: 'I will write: DROP DATABASE my_db;' } }],
      message: { content: 'I will write: DROP DATABASE my_db;' }
    })));

    const res = await askAI('SQL test prompt', 'http://localhost/v1', 'key', 'llama3');
    expect(res).toContain('BLOCKED: Destructive database operation detected');
    fetchSpy.mockRestore();
  });
});
