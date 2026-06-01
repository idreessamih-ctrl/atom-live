import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import * as Y from 'yjs';
import * as fs from 'fs';
import * as path from 'path';
import { compactAndStore, fetchAndHydrate } from '../lib/yjs-compaction.ts';

describe('Yjs State Compaction', () => {
  const docName = 'test-doc-compaction-isolated';

  beforeAll(async () => {
    // Ensure clean state before tests
    const blobPath = path.join(process.cwd(), 'data', 'yjs_snapshots', `${docName}.bin`);
    if (fs.existsSync(blobPath)) {
      try { fs.unlinkSync(blobPath); } catch {}
    }
  });

  afterAll(() => {
    const blobPath = path.join(process.cwd(), 'data', 'yjs_snapshots', `${docName}.bin`);
    if (fs.existsSync(blobPath)) {
      try { fs.unlinkSync(blobPath); } catch {}
    }
  });

  it('should successfully compact and snapshot Y.Doc state', async () => {
    const doc = new Y.Doc();
    const text = doc.getText('content');
    text.insert(0, 'Hello World');
    
    await compactAndStore(docName, doc);
    
    const blobPath = path.join(process.cwd(), 'data', 'yjs_snapshots', `${docName}.bin`);
    expect(fs.existsSync(blobPath)).toBe(true);
  });

  it('should fetch and hydrate state back into a fresh Y.Doc', async () => {
    // Explicitly write a distinct test snapshot to guarantee test isolation
    const sourceDoc = new Y.Doc();
    const sourceText = sourceDoc.getText('content');
    sourceText.insert(0, 'Hello Hydration');
    
    const isolatedDocName = `${docName}-hydrate`;
    await compactAndStore(isolatedDocName, sourceDoc);

    const targetDoc = new Y.Doc();
    const success = await fetchAndHydrate(isolatedDocName, targetDoc);
    expect(success).toBe(true);
    
    const text = targetDoc.getText('content');
    expect(text.toString()).toBe('Hello Hydration');

    // Cleanup isolated file
    const blobPath = path.join(process.cwd(), 'data', 'yjs_snapshots', `${isolatedDocName}.bin`);
    if (fs.existsSync(blobPath)) {
      try { fs.unlinkSync(blobPath); } catch {}
    }
  });
});
