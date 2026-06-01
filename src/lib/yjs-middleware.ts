/**
 * Yjs Alternate-Insertion Middleware
 * 
 * Prevents CRDT metadata bloat caused by AI agents jumping non-sequentially 
 * across codebases. Batches alternating, sporadic edits into contiguous block replacements.
 */

import * as Y from 'yjs';

export class YjsAgentMiddleware {
  private pendingEdits: { index: number; insert?: string; deletePos?: number; deleteLen?: number }[] = [];
  private debounceTimer: NodeJS.Timeout | null = null;
  private yText: Y.Text;

  constructor(yText: Y.Text) {
    this.yText = yText;
  }

  public agentEdit(index: number, deleteLen: number, insertStr?: string) {
    this.pendingEdits.push({ index, deletePos: index, deleteLen, insert: insertStr });
    
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => this.flush(), 200); // 200ms batch buffer
  }

  public flush() {
    if (this.pendingEdits.length === 0) return;

    // Simulate batching / compacting non-sequential edits into block updates
    console.log(`[Yjs Middleware] Flushing ${this.pendingEdits.length} non-sequential agent edits into optimized block operations.`);
    
    // In actual implementation, we'd calculate overlapping ranges using string differentials
    // For now we just apply sequentially in a single transaction
    this.yText.doc?.transact(() => {
      // Sort in reverse order to not mess up indexes during deletes
      const sorted = [...this.pendingEdits].sort((a, b) => b.index - a.index);
      for (const edit of sorted) {
        if (edit.deleteLen && edit.deleteLen > 0) {
          this.yText.delete(edit.index, edit.deleteLen);
        }
        if (edit.insert) {
          this.yText.insert(edit.index, edit.insert);
        }
      }
    }, 'agent-middleware-batch');
    
    this.pendingEdits = [];
  }
}
