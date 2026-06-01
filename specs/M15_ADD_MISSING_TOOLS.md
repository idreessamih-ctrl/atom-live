# M15 — Add Old Atom IDE Tools to n8n Pipeline

> ⚠️ **HERMES CORRECTION (M17/M18): This spec is INCORRECT.** 
> It tells AGY to use `require('fs')` and `require('path')` in n8n Code nodes — **n8n's sandbox FORBIDS these (Module 'fs' is disallowed).**
> It tells AGY to wire two outputs from one Code node — **n8n hangs on this (main[1] never receives data).**
> **SEE CONSTRAINTS.md Sections 9, 10, 11 for the correct patterns.** Do NOT follow the Code node examples in this spec.
> 
> AGY MUST read CONSTRAINTS.md before every build phase. Sections 9-11 are mandatory.

## Goal

Make the n8n pipeline functionally identical to the old Atom IDE by adding the 10 missing tools.

## Current State

40 nodes, 39 connections. Each phase has: Prepare Prompt → Call LLM → Callback.
Only tool available: `this.helpers.httpRequest()` for DeepSeek API calls.

## New Tools to Add

### 1. extractFiles() — After Phase 6 Call LLM

**Add new node: `Phase 6 - Extract Files`** (n8n-nodes-base.code)
- Insert BETWEEN "Phase 6 - Call LLM" and "Phase 6 - Callback"
- Code parses the LLM output for `<file path="...">content</file>` tags
- Writes each extracted file to `/home/node/projects/` (bind-mounted to /opt/data/atom-live/projects/)
- Passes file list + original data to the callback

```javascript
// Phase 6: Extract <file> tags and write to disk
const data = $input.first().json;
const llmOutput = data.llmResponse?.choices?.[0]?.message?.content || '';
const fs = require('fs');
const path = require('path');

const projectDir = '/home/node/projects';
if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir, { recursive: true });

// Extract all <file path="...">...</file> blocks
const fileRegex = /<file path="([^"]+)">([\s\S]*?)<\/file>/g;
const files = [];
let match;
while ((match = fileRegex.exec(llmOutput)) !== null) {
  const filePath = match[1];
  const content = match[2].trim();
  const fullPath = path.join(projectDir, filePath);
  
  // Create directories
  const dir = path.dirname(fullPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  fs.writeFileSync(fullPath, content, 'utf8');
  files.push({ path: filePath, written: true });
}

// Auto-fix common issues (self-healing)
// Fix .js imports → remove extension
const tsFiles = fs.readdirSync(projectDir, { recursive: true })
  .filter(f => f.endsWith('.ts'));
for (const f of tsFiles) {
  const fp = path.join(projectDir, f);
  let content = fs.readFileSync(fp, 'utf8');
  // Fix .js extensions in imports
  content = content.replace(/from\s+['"](\.\.[^'"]+)\.js['"]/g, "from '$1'");
  // Fix Zod v4 .errors → .issues
  content = content.replace(/\.errors\.map\(/g, '.issues.map(');
  content = content.replace(/\.errors\.join\(/g, '.issues.join(');
  fs.writeFileSync(fp, content, 'utf8');
}

return {
  ...data,
  extractedFiles: files,
  filesWritten: files.length,
  phaseOutput: JSON.stringify({ files: files.map(f => f.path), count: files.length })
};
```

**Rewire connections:**
- OLD: Phase 6 - Call LLM → Phase 6 - Callback
- NEW: Phase 6 - Call LLM → Phase 6 - Extract Files → Phase 6 - Callback

### 2. Domain Extraction — Add to Phase 6 Prepare Prompt

Replace the current Phase 6 Prepare Prompt jsCode to first call LLM for domain extraction, then build the code generation prompt.

Add a SECOND LLM call: Call LLM to determine entities, repos, routes, framework, then inject those into the Phase 6 generation prompt.

**Actually simpler approach:** Just add domain extraction logic in Phase 1 or Phase 3 that determines the tech stack, then pass it forward through the pipeline to Phase 6.

### 3. Contradiction Detection — Add to Phase 3 Prepare Prompt

Add an extra LLM call in Phase 3 that checks for tech contradictions before the architecture prompt:

```javascript
const contradictionPrompt = `Analyze this project for contradictory requirements:
${idea}

Check for conflicts in: databases (PostgreSQL+MongoDB), frameworks (React+Vue+Angular), bundlers (Vite+Webpack), paradigms (REST+GraphQL+tRPC), ORMs (Prisma+TypeORM+Drizzle), runtimes (Node+Bun+Deno).

Return JSON: {"contradictions":true/false, "chosen":{"database":"...","framework":"...","frontend":"...","reason":"..."}}`
```

Store the resolved tech choices and pass them downstream.

### 4. Self-Healing / Retry — Enable on all Call LLM nodes

All 13 "Call LLM" nodes already have `continueOnFail: true`. Add retry logic:

In each Call LLM node, after the catch block, add a retry mechanism:
```javascript
// If failed, retry once with a different approach
if (error && retryCount === 0) {
  // Prepare retry with error context
  retryCount++;
  // Re-call LLM with error context
}
```

n8n also supports built-in retry via node settings:
```json
"retryOnFail": true,
"maxTries": 3,
"waitBetweenTries": 30000
```

### 5. Verification — Replace Phase 13 Execute Command

Current: `cd /projects && bun run typecheck` (fails — no bun, no /projects)
New: Real TypeScript verification

```bash
cd /home/node/projects && \
npm install --no-audit --no-fund 2>&1 && \
npx tsc --noEmit 2>&1 && \
echo "VERIFICATION: PASS" || echo "VERIFICATION: FAIL"
```

Also generate `BUILD_ERRORS.md` and `FAILURE_AUDIT.md` on failure.

### 6. GitHub Push — New node in Phase 11

Add after "Phase 11 - Callback":
```bash
cd /home/node/projects && \
git init && \
git add -A && \
git commit -m "Atom IDE generated codebase" && \
git remote add origin https://TOKEN@github.com/idreessamih-ctrl/atom-generated-$(date +%s).git && \
git push -u origin main
```

### 7. Memory Context — Add to Phase 1 Prepare Prompt

Query the orchestrator API for existing project memory and inject it into the prompt:
```javascript
const memoryRes = await this.helpers.httpRequest({
  method: 'GET',
  url: 'http://api:3001/api/memory',
  headers: { 'Authorization': 'Bearer atom-secret-key' }
});
const memoryContext = memoryRes.map(m => `[${m.key}]: ${m.value}`).join('\n');
```

### 8. Project Map — Add after Phase 4

Generate `PROJECT_MAP.md` and read it for subsequent phases:
```javascript
// Generate project map from written files
const files = fs.readdirSync('/home/node/projects', { recursive: true });
const map = files.map(f => `- /${f}`).join('\n');
fs.writeFileSync('/home/node/projects/PROJECT_MAP.md', `# Project Map\n\n${map}`);
```

### 9. Failure Audit — Add to Phase 13

On failure, generate:
- `FAILURE_AUDIT.md` with error details + compilation results
- Update workflow_phases table with audit output

### 10. Run Server & Test Routes — Add to Phase 13

After TypeScript compilation passes:
```bash
# Start server on random port
cd /home/node/projects && \
PORT=$((30000 + RANDOM % 1000)) && \
npx tsx src/server.ts &
sleep 3
# Test health endpoint
curl -s http://localhost:$PORT/health && echo "SERVER: OK"
# Kill server
kill %1
```

## Implementation Plan

### Phase A: Add extractFiles node (Tool #1)
- Add new Code node after Phase 6 Call LLM
- Rewire connections
- Test that files are written to /home/node/projects/

### Phase B: Add retry to all Call LLM nodes (Tool #4)
- Add `retryOnFail`, `maxTries`, `waitBetweenTries` to all 13 Call LLM nodes

### Phase C: Replace Phase 13 verification (Tools #5, #9, #10)
- Replace Execute Command with real TypeScript compilation
- Add server startup + route testing
- Add FAILURE_AUDIT.md generation

### Phase D: Add contradiction detection (Tool #3)
- Add extra logic in Phase 3 Prepare Prompt

### Phase E: Add memory context (Tools #7, #8)
- Query orchestrator API for memory
- Generate PROJECT_MAP.md

### Phase F: Add GitHub push (Tool #6)
- New Execute Command node in Phase 11

## File to Modify

`/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json`

## Verification

After all changes:
1. Import into n8n
2. Activate
3. Trigger webhook with: "Build a simple REST API with Express, TypeScript, and SQLite"
4. Verify:
   - Files extracted to /home/node/projects/
   - TypeScript compilation runs in Phase 13
   - Contradiction detection runs in Phase 3
   - Memory context included in prompts

## CRITICAL CONSTRAINTS

- n8n container has: Node.js, npm/npx, git. Does NOT have: bun, python3, curl, bash.
- /home/node/projects/ is bind-mounted to host /opt/data/atom-live/projects/
- All Code nodes must use $input.first().json (NO cross-references)
- Use require() for fs/path in n8n Code nodes (Node.js environment)
- Use this.helpers.httpRequest() for HTTP calls (NOT fetch or axios)
