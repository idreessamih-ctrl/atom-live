# M19: Fix Execute Command Nodes — Python 3 Missing + Passthrough Violations

> **⚠️ READ CONSTRAINTS.md SECTIONS 9-11 BEFORE BUILDING.**
> This spec builds on M17/M18 lessons. Do NOT repeat those mistakes.

## Problem

Execution #5 revealed 3 critical issues in Execute Command nodes:

### 1. Phase 6 Extract Files uses Python 3 — which DOES NOT EXIST in n8n container
- n8n container: Alpine-based, has Node 24, npm, npx, git, sh
- **NO python3, NO bash, NO curl** (only wget)
- Current command: `python3 -c "..."`  three times → ALL FAIL
- Result: files never extracted to `/home/node/projects/`

### 2. Phase 4 Project Map violates passthrough (Section 11)
- Does NOT read stdin — drops upstream data (callbackUrl, apiKey, idea)
- Outputs only `{"projectMap": "generated"}` 
- Downstream nodes lose critical fields

### 3. Phase 11 GitHub Push + Phase 13 Execute Command also violate passthrough
- Same pattern: output only their own result, drop upstream data

## Environment Reality

```
n8n container (atom_n8n):
  Node.js: v24.15.0
  npm: 11.14.1
  npx: 11.14.1
  git: ✅
  bash: ❌ (sh only)
  python3: ❌
  curl: ❌
  wget: ✅
  Shell: /bin/sh (NOT bash)
```

## What You Must Fix

### Fix 1: Phase 6 Extract Files → Rewrite in Node.js

**Delete the current command entirely.** Replace with a NEW Execute Command that uses Node.js.

The workflow JSON is at: `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json`
The node to modify: `Phase 6 - Extract Files` (id=phase-6-extract)

**New command** (single Node.js script, no Python):

```javascript
#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// 1. READ stdin (upstream data)
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => input += chunk);
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  
  // 2. Extract LLM content
  const llmContent = data.llmResponse?.choices?.[0]?.message?.content || data.content || '';
  
  const projectDir = '/home/node/projects';
  if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir, { recursive: true });
  
  // 3. Extract <file path="...">...</file> tags
  const fileRegex = /<file path="([^"]+)">([\s\S]*?)<\/file>/g;
  const files = [];
  let match;
  while ((match = fileRegex.exec(llmContent)) !== null) {
    const filePath = match[1];
    const content = match[2].trim();
    const fullPath = path.join(projectDir, filePath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    files.push({ path: filePath, written: true });
  }
  
  // 4. Auto-fix common TypeScript issues
  function walkDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fp = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(fp);
      } else if (entry.name.endsWith('.ts')) {
        let content = fs.readFileSync(fp, 'utf8');
        content = content.replace(/from\s+['"](\.[^'"]+)\.js['"]/g, "from '$1'");
        content = content.replace(/\.errors\.map\(/g, '.issues.map(');
        content = content.replace(/\.errors\.join\(/g, '.issues.join(');
        fs.writeFileSync(fp, content, 'utf8');
      }
    }
  }
  walkDir(projectDir);
  
  // 5. MERGE results back and output
  data.extractedFiles = { filesWritten: files.length, files: files.map(f => f.path) };
  data.phaseOutput = JSON.stringify({ filesWritten: files.length });
  console.log(JSON.stringify(data));
});
```

### Fix 2: Phase 4 Project Map → Fix passthrough

**Node**: `Phase 4 - Project Map` (id=phase-4-project-map)

**Current (broken)** — drops all upstream data:
```bash
mkdir -p /home/node/projects && (ls -laR ...) && echo '{"projectMap": "generated"}'
```

**Replace with** (sh-compatible, reads stdin, merges results):
```sh
#!/bin/sh
INPUT=$(cat)
mkdir -p /home/node/projects
ls -laR /home/node/projects/ > /home/node/projects/PROJECT_MAP.md 2>&1 || echo '# Project Map\n\nNo files generated yet' > /home/node/projects/PROJECT_MAP.md
echo "$INPUT" | node -e "
const fs=require('fs');
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
  const data=JSON.parse(d);
  data.projectMap='generated';
  data.phaseOutput=JSON.stringify({projectMap:'generated'});
  console.log(JSON.stringify(data));
});
"
```

### Fix 3: Phase 11 GitHub Push → Fix passthrough

**Node**: `Phase 11 - GitHub Push` (id=phase-11-git-push)

**Current (broken)**:
```bash
git init && git add -A && git commit -m 'Atom IDE generated'
```

**Replace with** (sh-compatible, passthrough):
```sh
#!/bin/sh
INPUT=$(cat)
cd /home/node/projects
git init 2>/dev/null
git add -A 2>/dev/null
git commit -m "Atom IDE generated" 2>/dev/null
STATUS=$?
echo "$INPUT" | node -e "
const fs=require('fs');
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
  const data=JSON.parse(d);
  data.gitPush={status:$STATUS};
  data.phaseOutput=JSON.stringify({gitPush:'done'});
  console.log(JSON.stringify(data));
});
"
```

### Fix 4: Phase 13 Execute Command → Fix passthrough

**Node**: `Phase 13 - Execute Command` (id=phase-13-execute)

**Current (broken)**:
```bash
cd /home/node/projects && npm install --no-audit --no-fund 2>&1 && npx tsc --noEmit 2>&1
```

**Replace with** (sh-compatible, passthrough):
```sh
#!/bin/sh
INPUT=$(cat)
cd /home/node/projects
npm install --no-audit --no-fund 2>&1 || true
npx tsc --noEmit 2>&1
TSC_EXIT=$?
echo "$INPUT" | node -e "
const fs=require('fs');
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
  const data=JSON.parse(d);
  data.verification={tscExitCode:$TSC_EXIT};
  data.phaseOutput=JSON.stringify({verification:$TSC_EXIT===0?'PASS':'FAIL'});
  console.log(JSON.stringify(data));
});
"
```

## Files to Modify

Single file: `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json`

Four nodes to update:
1. `phase-6-extract` — replace command with Node.js version
2. `phase-4-project-map` — add stdin passthrough
3. `phase-11-git-push` — add stdin passthrough
4. `phase-13-execute` — add stdin passthrough

## CRITICAL RULES (from CONSTRAINTS.md)

- ❌ NO `require('fs')` in Code nodes — only in Execute Command nodes (Section 9)
- ❌ NO `python3` anywhere — it doesn't exist (Section 1)
- ❌ NO `bash` shebang — use `#!/bin/sh` (Section 1)
- ❌ NO `$()` cross-references in Code node jsCode (Section 8)
- ✅ Every Execute Command MUST: read stdin → do work → merge results → output JSON (Section 11)
- ✅ Use Node.js for complex logic in Execute Commands

## Verification

After editing the JSON:
```bash
grep -c 'python3' workflows/atom-13-phase-pipeline.json  # must be 0
python3 -m json.tool workflows/atom-13-phase-pipeline.json  # must pass
grep -c 'require.*fs' workflows/atom-13-phase-pipeline.json  # only in Execute Command nodes
```

## Steps

1. Read the workflow JSON
2. Read CONSTRAINTS.md Sections 1, 9, 10, 11
3. Update the 4 Execute Command nodes as specified above
4. Verify: no python3 references, valid JSON, correct wiring
5. Commit: `git add -A && git commit -m "M19: fix Execute Command nodes — Node.js rewrite + passthrough" && git push origin master`

DO NOT import or test. Just modify and verify the JSON.
BUILD NOW.
