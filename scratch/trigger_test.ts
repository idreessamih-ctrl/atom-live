// import fetch from 'node-fetch';
import { createDecipheriv } from 'crypto';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environmental settings from parent server
dotenv.config({ path: path.join(__dirname, '..', '.env') });

function decrypt(text: string): string {
  const masterKey = process.env.SECRETS_MASTER_KEY || '41c0702dd1e5e137fb92a5fd38e6f38b';
  const key = masterKey.slice(0, 32);
  const parts = text.split(':');
  const iv = Buffer.from(parts.shift() as string, 'hex');
  const encText = Buffer.from(parts.join(':'), 'hex');
  const decipher = createDecipheriv('aes-256-cbc', Buffer.from(key), iv);
  let dec = decipher.update(encText);
  dec = Buffer.concat([dec, decipher.final()]);
  return dec.toString();
}

async function triggerAndMonitor() {
  console.log("=== TRIGGERING TEST WORKFLOW: Task Planner API (Backend-Only) ===");
  
  const rawApiKey = process.env.ATOM_API_KEY || 'd1e5d9dc9423fb16fd9b5171f462a939:976b0cb8e961ec31eca87bc30aecc0c8';
  let token = rawApiKey;
  if (rawApiKey.includes(':')) {
    try {
      token = decrypt(rawApiKey);
    } catch (e) {
      console.warn("Decryption failed, using raw key", e);
    }
  }

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 1. Post to chat endpoint to trigger workflow creation
  const chatRes = await fetch('http://127.0.0.1:3001/api/chat', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      messages: [
        { role: 'user', content: 'create project Task Planner API' }
      ],
      projectId: 'new'
    })
  });

  if (!chatRes.ok) {
    const errorText = await chatRes.text();
    throw new Error(`Failed to post to chat API: ${chatRes.status} ${chatRes.statusText} - ${errorText}`);
  }

  const responseText = await chatRes.text();
  console.log("Raw SSE response:\n", responseText);

  // Parse workflow ID from reply text in the SSE stream
  const match = responseText.match(/Workflow ID: (\d+)/);
  let wfId: number | null = null;
  if (match && match[1]) {
    wfId = parseInt(match[1]);
  } else {
    // Fallback search
    console.log("Searching workflows list...");
    const listRes = await fetch('http://127.0.0.1:3001/api/workflows', {
      headers: authHeaders
    });
    const listData = await listRes.json() as { workflows: any[] };
    if (listData.workflows && listData.workflows.length > 0) {
      // Get the most recent running one
      const runningWf = listData.workflows.find(w => w.status === 'running');
      if (runningWf) wfId = runningWf.id;
    }
  }

  if (!wfId) {
    console.error("❌ No active running workflow found!");
    process.exit(1);
  }

  console.log(`\n🎉 Workflow #${wfId} successfully active! Monitoring progress...\n`);

  // 3. Poll workflow details until completed or failed
  const maxPolls = 150;
  for (let i = 0; i < maxPolls; i++) {
    const detailRes = await fetch(`http://127.0.0.1:3001/api/workflows/${wfId}`, {
      headers: authHeaders
    });
    if (!detailRes.ok) {
      console.log(`Failed to fetch details: ${detailRes.statusText}`);
      await new Promise(r => setTimeout(r, 5000));
      continue;
    }

    const detailData = await detailRes.json() as { workflow: any; phases: any[] };
    const wf = detailData.workflow;
    const phases = detailData.phases || [];

    console.log(`[Poll ${i + 1}] Status: ${wf.status} | Active Phase Num: ${wf.current_phase + 1}`);
    
    // Print summary of phases
    for (const ph of phases) {
      console.log(`  Phase ${ph.phase_number}: ${ph.phase_name} -> ${ph.status}`);
      if (ph.phase_number === 5 && ph.status === 'done') {
        console.log(`    ℹ️ Phase 5 output details: ${ph.output?.slice(0, 80)}`);
      }
      if (ph.phase_number === 13 && ph.status === 'done') {
        console.log(`    🎉 Verification succeeded! Output summary:`);
        console.log(ph.output?.slice(-800));
      }
      if (ph.status === 'failed') {
        console.error(`  ❌ Phase ${ph.phase_number} failed! Error:`);
        console.error(ph.output);
        process.exit(1);
      }
    }

    if (wf.status === 'completed') {
      console.log(`\n🎉 WORKFLOW COMPLETED SUCCESSFULLY! All 13 phases completed.`);
      break;
    }
    if (wf.status === 'failed') {
      console.error(`\n❌ WORKFLOW FAILED! Check logs.`);
      process.exit(1);
    }

    // Wait 8 seconds
    await new Promise(r => setTimeout(r, 8000));
  }
}

triggerAndMonitor().catch(e => {
  console.error("Test execution crashed:", e);
  process.exit(1);
});
