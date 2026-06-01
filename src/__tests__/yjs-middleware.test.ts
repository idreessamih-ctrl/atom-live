import { describe, it, expect, vi } from 'vitest';
import * as Y from 'yjs';
import { YjsAgentMiddleware } from '../lib/yjs-middleware.ts';

describe('Yjs Agent Insertion Middleware', () => {
  it('should batch and flush non-sequential agent edits correctly', async () => {
    const doc = new Y.Doc();
    const text = doc.getText('content');
    text.insert(0, 'Original Text');

    const middleware = new YjsAgentMiddleware(text);
    
    // Perform sporadic edits
    middleware.agentEdit(0, 8, 'Optimized'); // Delete "Original" and insert "Optimized"
    
    // Wait for the debounce flush (200ms)
    await new Promise(r => setTimeout(r, 300));
    
    expect(text.toString()).toBe('Optimized Text');
  });

  it('should allow immediate manual flush of pending edits', () => {
    const doc = new Y.Doc();
    const text = doc.getText('content');
    text.insert(0, 'Original Text');

    const middleware = new YjsAgentMiddleware(text);
    middleware.agentEdit(9, 4, 'Code'); // Replace "Text" with "Code"
    middleware.flush();
    
    expect(text.toString()).toBe('Original Code');
  });
});
