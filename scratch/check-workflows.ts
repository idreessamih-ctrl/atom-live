import { createDecipheriv } from 'crypto';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function checkWorkflows() {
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

  const listRes = await fetch('http://127.0.0.1:3001/api/workflows', {
    headers: authHeaders
  });
  if (!listRes.ok) {
    throw new Error(`Failed to list: ${listRes.status} ${listRes.statusText}`);
  }
  const listData = await listRes.json() as { workflows: any[] };
  console.log("Workflows:");
  for (const wf of listData.workflows || []) {
    console.log(`- ID: ${wf.id} | Status: ${wf.status} | Idea: ${wf.idea} | Current Phase: ${wf.current_phase}`);
  }
}

checkWorkflows().catch(console.error);
