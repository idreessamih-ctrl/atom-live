import { runAutomatedCodeAudit } from './src/lib/audit.ts';
import { verifyProjectCodebase } from './src/lib/verify.ts';

async function main() {
  const projectDir = '/tmp/atom-builds/atom_5';
  console.log(`=== RUNNING PROGRAMMATIC CODE AUDIT FOR COLLABDOC ===`);
  const auditRes = await runAutomatedCodeAudit(projectDir);
  console.log(`Audit Success: ${auditRes.success}`);
  console.log(auditRes.log);

  console.log(`\n=== RUNNING PROGRAMMATIC SELF-VERIFICATION FOR COLLABDOC ===`);
  const verifyRes = await verifyProjectCodebase(projectDir);
  console.log(`Verification Success: ${verifyRes.success}`);
  console.log(verifyRes.log);
}

main().catch(console.error);
