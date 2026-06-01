import { getOctokit, sshExec } from './src/lib/agent-tools.ts';
import dotenv from 'dotenv';
dotenv.config();

async function loadSystemSettings() {
  try {
    const { pool } = await import('./src/lib/pg.ts');
    const res = await pool.query('SELECT key, value FROM system_settings');
    for (const row of res.rows) {
      process.env[row.key] = row.value;
    }
  } catch(e) {}
}

async function testConnections() {
  await loadSystemSettings();
  console.log('Testing GitHub...');
  try {
    const octokit = getOctokit();
    const { data } = await octokit.rest.users.getAuthenticated();
    console.log('GitHub Auth Success! User:', data.login);
  } catch (e: any) {
    console.error('GitHub Auth Failed:', e.message);
  }

  console.log('\nTesting SSH...');
  try {
    const output = await sshExec(process.env.VPS_HOST || '', 'echo "SSH Connection Successful!"');
    console.log('SSH Output:', output.trim());
  } catch (e: any) {
    console.error('SSH Failed:', e.message);
  }
}

testConnections();
