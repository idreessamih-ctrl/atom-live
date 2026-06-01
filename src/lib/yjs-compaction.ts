import * as Y from 'yjs';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Yjs State Compaction and Hydration
 * 
 * Implements Out-of-Band Yjs State Compaction to prevent metadata bloat by
 * periodically snapshotting inactive Y.Docs and tearing them down from memory.
 */

// Mock S3/Blob storage path for now
const STORAGE_DIR = path.join(process.cwd(), 'data', 'yjs_snapshots');

if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

export async function compactAndStore(docName: string, doc: Y.Doc): Promise<void> {
  console.log(`[Yjs compaction] Compacting document ${docName}...`);
  // Y.encodeStateAsUpdateV2 serializes the current state efficiently.
  const update = Y.encodeStateAsUpdateV2(doc);
  const blobPath = path.join(STORAGE_DIR, `${docName}.bin`);

  // Mocking upload to S3
  fs.writeFileSync(blobPath, update);
  console.log(`[Yjs compaction] Compacted and stored to mock S3: ${blobPath}`);
}

export async function fetchAndHydrate(docName: string, targetDoc: Y.Doc): Promise<boolean> {
  const blobPath = path.join(STORAGE_DIR, `${docName}.bin`);
  if (fs.existsSync(blobPath)) {
    console.log(`[Yjs hydration] Fetching snapshot for ${docName}...`);
    const update = fs.readFileSync(blobPath);
    Y.applyUpdateV2(targetDoc, update);
    console.log(`[Yjs hydration] Snapshot applied to ${docName}.`);
    return true;
  }
  return false;
}

/**
 * Sweeps the provided docs map to compact and evict inactive documents.
 */
export function startIdleSweeper(docs: Map<string, any>) {
  const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 mins
  setInterval(() => {
    const now = Date.now();
    for (const [docName, docWrapper] of docs.entries()) {
      // y-websocket creates a wrapper with connections
      if (docWrapper.conns.size === 0) {
        // Mock idle timeout check if we had last connection time tracking
        // For demonstration, we compact any empty ones immediately on sweep
        console.log(`[Yjs Sweeper] Found idle document ${docName}, compacting...`);
        compactAndStore(docName, docWrapper).then(() => {
          // Evict from memory
          docs.delete(docName);
        });
      }
    }
  }, 60 * 1000); // Check every minute
}
