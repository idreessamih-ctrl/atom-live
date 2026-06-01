import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import { extractFiles } from './src/lib/pipeline.ts';

const pool = new Pool({
  connectionString: process.env.STUDIO_DATABASE_URL || 'postgresql://atomuser:atompwd@db:5432/atomdb'
});

async function restore() {
  const workflowId = 8;
  const projectDir = path.join('/tmp', 'atom-builds', 'atom_' + workflowId);
  console.log(`Restoring workspace for Workflow #${workflowId} in ${projectDir}...`);

  fs.mkdirSync(projectDir, { recursive: true });

  const res = await pool.query('SELECT phase_number, output FROM workflow_phases WHERE workflow_id = $1 ORDER BY phase_number ASC', [workflowId]);
  
  let fileCount = 0;
  for (const row of res.rows) {
    if (!row.output) continue;
    const files = extractFiles(row.output);
    for (const file of files) {
      const fullPath = path.join(projectDir, file.path);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, file.content.trim(), 'utf8');
      fileCount++;
    }
  }

  console.log(`Successfully restored ${fileCount} files in ${projectDir}!`);
  await pool.end();
}

restore().catch(console.error);
