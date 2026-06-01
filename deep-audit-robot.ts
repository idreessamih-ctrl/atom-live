import { executeTool } from './src/lib/agent-tools.ts';

async function auditTools() {
  console.log('--- STARTING COMPREHENSIVE TOOL AUDIT ---');

  // Test 1: list_dir
  console.log('\n[Test 1] list_dir .');
  try {
    const listRes = await executeTool('list_dir', { path: '.' });
    console.log('Result:', listRes.substring(0, 100) + '...');
  } catch(e) { console.error('Failed list_dir', e); }

  // Test 2: write_file and read_file
  console.log('\n[Test 2] write_file and read_file');
  try {
    const writeRes = await executeTool('write_file', { path: 'test-artifact.txt', content: 'Audit Pass' });
    console.log('Write:', writeRes);
    const readRes = await executeTool('read_file', { path: 'test-artifact.txt' });
    console.log('Read:', readRes);
  } catch(e) { console.error('Failed read/write', e); }

  // Test 3: deep_research
  console.log('\n[Test 3] deep_research (mock query without API keys)');
  try {
    const drRes = await executeTool('deep_research', { query: 'test dummy query' });
    console.log('Deep Research output snippet:', String(drRes).substring(0, 150));
  } catch(e) { console.error('Failed deep_research', e); }

  console.log('\n--- AUDIT COMPLETE ---');
}

auditTools();
