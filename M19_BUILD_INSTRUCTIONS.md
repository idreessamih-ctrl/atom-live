# M19 BUILD: Fix Execute Command Nodes

## ⚠️ READ CONSTRAINTS.md SECTIONS 1, 9, 10, 11 BEFORE WRITING ANY CODE.

## Context
n8n container (atom_n8n) has NO Python 3. It has: Node 24, npm, npx, git, sh (NOT bash), wget.
The 4 Execute Command nodes are broken — they use python3 or drop upstream data.

## Task
Edit `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json` and fix these 4 nodes:

### 1. Phase 6 - Extract Files (id=phase-6-extract)
**Current problem**: Uses `python3 -c "..."` three times. Python doesn't exist in n8n.
**Fix**: Replace entire command with a Node.js script that:
- Reads stdin JSON (upstream data has llmResponse, callbackUrl, apiKey, etc.)
- Extracts `<file path="...">...</file>` tags from llmResponse.choices[0].message.content
- Writes each file to /home/node/projects/
- Auto-fixes .ts files (remove .js imports, .errors → .issues)
- MERGES extraction results BACK into original data
- Outputs merged JSON to stdout

Use this exact Node.js command:
```
#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => input += chunk);
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  const llmContent = data.llmResponse?.choices?.[0]?.message?.content || data.content || '';
  const projectDir = '/home/node/projects';
  if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir, { recursive: true });
  const fileRegex = /<file path="([^"]+)">([\s\S]*?)<\/file>/g;
  const files = [];
  let match;
  while ((match = fileRegex.exec(llmContent)) !== null) {
    const filePath = match[1]; const content = match[2].trim();
    const fullPath = path.join(projectDir, filePath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    files.push({ path: filePath, written: true });
  }
  function walkDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fp = path.join(dir, entry.name);
      if (entry.isDirectory()) walkDir(fp);
      else if (entry.name.endsWith('.ts')) {
        let c = fs.readFileSync(fp, 'utf8');
        c = c.replace(/from\s+['"](\.[^'"]+)\.js['"]/g, "from '$1'");
        c = c.replace(/\.errors\.map\(/g, '.issues.map(');
        c = c.replace(/\.errors\.join\(/g, '.issues.join(');
        fs.writeFileSync(fp, c, 'utf8');
      }
    }
  }
  walkDir(projectDir);
  data.extractedFiles = { filesWritten: files.length, files: files.map(f => f.path) };
  data.phaseOutput = JSON.stringify({ filesWritten: files.length });
  console.log(JSON.stringify(data));
});
```

### 2. Phase 4 - Project Map (id=phase-4-project-map)
**Current problem**: Outputs only `{"projectMap":"generated"}` — drops callbackUrl/apiKey/idea etc.
**Fix**: Read stdin, do the ls, merge results, output merged JSON.
```
#!/bin/sh
INPUT=$(cat)
mkdir -p /home/node/projects
ls -laR /home/node/projects/ > /home/node/projects/PROJECT_MAP.md 2>&1 || echo '# Project Map\n\nNo files generated yet' > /home/node/projects/PROJECT_MAP.md
echo "$INPUT" | node -e "const fs=require('fs');let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const data=JSON.parse(d);data.projectMap='generated';data.phaseOutput=JSON.stringify({projectMap:'generated'});console.log(JSON.stringify(data));});"
```

### 3. Phase 11 - GitHub Push (id=phase-11-git-push)
**Current problem**: `git init && git add -A && git commit` — drops upstream data.
**Fix**: Read stdin, run git, merge results.
```
#!/bin/sh
INPUT=$(cat)
cd /home/node/projects
git init 2>/dev/null
git add -A 2>/dev/null
git commit -m "Atom IDE generated" 2>/dev/null
GIT_EXIT=$?
echo "$INPUT" | node -e "const fs=require('fs');let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const data=JSON.parse(d);data.gitPush={status:$GIT_EXIT};data.phaseOutput=JSON.stringify({gitPush:'done'});console.log(JSON.stringify(data));});"
```

### 4. Phase 13 - Execute Command (id=phase-13-execute)
**Current problem**: `cd /home/node/projects && npm install && npx tsc --noEmit` — drops upstream data.
**Fix**: Read stdin, run commands, merge results.
```
#!/bin/sh
INPUT=$(cat)
cd /home/node/projects
npm install --no-audit --no-fund 2>&1 || true
npx tsc --noEmit 2>&1
TSC_EXIT=$?
echo "$INPUT" | node -e "const fs=require('fs');let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const data=JSON.parse(d);data.verification={tscExitCode:$TSC_EXIT};data.phaseOutput=JSON.stringify({verification:$TSC_EXIT===0?'PASS':'FAIL'});console.log(JSON.stringify(data));});"
```

## CRITICAL RULES
- ❌ NO `python3` anywhere in the workflow JSON
- ❌ NO `bash` — use `#!/bin/sh`
- ❌ NO `$()` cross-references in Code node jsCode
- ✅ Every Execute Command reads stdin, merges results, outputs merged JSON
- ✅ Use `require('fs')` ONLY in Execute Command nodes, NEVER in Code nodes

## Verification
```bash
grep -c 'python3' workflows/atom-13-phase-pipeline.json  # MUST be 0
python3 -m json.tool workflows/atom-13-phase-pipeline.json  # MUST pass
grep -c 'require.*fs' workflows/atom-13-phase-pipeline.json  # only in Execute Command context
```

## Steps
1. Read the workflow JSON
2. Read CONSTRAINTS.md completely
3. Update the 4 nodes as specified
4. Verify checks pass
5. Commit: `git add -A && git commit -m "M19: fix Execute Command nodes — Node.js rewrite + passthrough" && git push origin master`

BUILD NOW. Do NOT import or test. Just modify and verify the JSON.
