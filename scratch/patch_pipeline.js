const fs = require('fs');

let content = fs.readFileSync('src/lib/pipeline.ts', 'utf8');

// 1. Upgraded mock prompts replacement using index search
const startSearch = '      if (phaseInfo.num === 2) {';
const endSearch = '    // Add strict port conflict rules for DevOps Phase';

const startIndex = content.indexOf(startSearch);
const endIndex = content.indexOf(endSearch);

if (startIndex !== -1 && endIndex !== -1) {
  console.log("Found bounds for mock prompts replacement.");
  const upgradedMockPrompts = fs.readFileSync('scratch/upgraded_prompts.txt', 'utf8');
  
  // Replace the entire block
  const before = content.substring(0, startIndex);
  const after = content.substring(endIndex);
  content = before + upgradedMockPrompts + '\n      }\n      \n' + after;
  console.log("Mock prompts replaced successfully.");
} else {
  console.error("ERROR: Mock prompts bounds not found!");
  process.exit(1);
}

// 2. Add Code Audit (Phase 6b) inside runMockWorkflowBackground
const targetMockAudit = `    if (phaseInfo.num === 6 || phaseInfo.num === 7) {
      const reviewPrompt = \`======= ENTERPRISE QA & SECURITY AUDIT =======\\nYou are a QA Lead reviewing the following output for Phase \${phaseInfo.num}:\\n\\n\${outputOut}\\n\\n=== AUDIT DIRECTIVES ===\\nIf flawless output PASS.\\nIf any weaknesses, output CORRECTIONS AND PATCHES.\`;`;

const replacementMockAudit = `    if (phaseInfo.num === 6) {
      try {
        const pt = await import('path');
        const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
        const { runAutomatedCodeAudit } = await import('./audit.ts');
        const auditResult = await runAutomatedCodeAudit(projectDir);
        outputOut += \`\\n\\n\${auditResult.log}\`;
      } catch (auditErr) {
        console.error("Audit failed:", auditErr);
        outputOut += \`\\n\\n=== AUTOMATED CODE AUDIT ERROR ===\\n\${auditErr.message || String(auditErr)}\`;
      }
    }

    if (phaseInfo.num === 6 || phaseInfo.num === 7) {
      const reviewPrompt = \`======= ENTERPRISE QA & SECURITY AUDIT =======\\nYou are a QA Lead reviewing the following output for Phase \${phaseInfo.num}:\\n\\n\${outputOut}\\n\\n=== AUDIT DIRECTIVES ===\\nIf flawless output PASS.\\nIf any weaknesses, output CORRECTIONS AND PATCHES.\`;`;

content = content.replace(targetMockAudit, replacementMockAudit);

// 3. Add Phase 5 skip and Phase 13 programmatic execution inside mock background loop
const targetMockLoopStart = `      p.status = 'running'; saveState();
      wf.current_phase = phaseInfo.num - 1; saveState();`;

const replacementMockLoopStart = `      if (phaseInfo.num === 5) {
        const isFrontend = wf.idea.match(/ui|dashboard|frontend|web app|browser|spa|react|page|screen|view/i);
        if (!isFrontend) {
          p.status = 'done';
          p.output = 'Skipped (Backend-only project)';
          p.completed_at = Date.now();
          saveState();
          emitWorkflowUpdate(workflowId);
          continue;
        }
      }

      if (phaseInfo.num === 13) {
        p.status = 'running'; saveState();
        wf.current_phase = 12; saveState();
        wf.status = 'running'; saveState();
        wf.updated_at = Date.now();
        emitWorkflowUpdate(workflowId);

        const pt = await import('path');
        const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
        
        const { verifyProjectCodebase } = await import('./verify.ts');
        const result = await verifyProjectCodebase(fs.existsSync(projectDir) ? projectDir : pt.join('.', 'atom-builds', 'atom_' + workflowId));
        
        p.status = result.success ? 'done' : 'failed';
        p.output = result.log;
        p.completed_at = Date.now();
        saveState();

        if (!result.success) {
          wf.status = 'failed'; saveState();
          emitWorkflowUpdate(workflowId);
          break;
        } else {
          wf.status = 'completed'; saveState();
          emitWorkflowUpdate(workflowId);
        }
        continue;
      }

      p.status = 'running'; saveState();
      wf.current_phase = phaseInfo.num - 1; saveState();`;

content = content.replace(targetMockLoopStart, replacementMockLoopStart);

fs.writeFileSync('src/lib/pipeline.ts', content, 'utf8');
console.log("PIPELINE PATCH APPLIED SUCCESSFULLY!");
