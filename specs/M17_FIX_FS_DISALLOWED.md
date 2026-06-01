# M17: Fix "Module 'fs' is disallowed" in Code Nodes

## Problem
Execution #11 and #12 both errored. Root cause: `Module 'fs' is disallowed` in n8n's JavaScript task runner sandbox. Code nodes cannot use `require('fs')`, `require('path')`, or any Node.js built-in modules. Only `this.helpers.httpRequest()` is allowed.

Two nodes are affected:
1. **Phase 4 - Callback** — has `require('fs')` block that generates PROJECT_MAP.md
2. **Phase 6 - Extract Files** — entire Code node uses `require('fs')` and `require('path')` to write extracted files to disk

## Your Task

Fix both nodes so they work in n8n's sandbox.

## Constraints
- ❌ No `require('fs')`, `require('path')`, or ANY Node.js built-in modules in Code nodes
- ❌ No `$(` cross-references in n8n expressions (allowed in bash scripts only)
- ✅ Execute Command nodes CAN use shell commands, Python, Node.js freely
- ✅ Execute Command nodes receive previous node's JSON output on stdin
- ⚠️ Execute Command nodes only pass their OWN stdout as JSON to the next node — they do NOT automatically pass through upstream data. If the next node needs the original data (like callbackUrl, apiKey), your command must read stdin, merge results, and output the merged JSON.

## Fix 1: Phase 4 PROJECT_MAP.md

**Delete the `require('fs')` block** from Phase 4 Callback's jsCode. Find and remove:
```
// Generate PROJECT_MAP.md
const fs = require('fs');
const path = require('path');
...all lines up to and including the fs.writeFileSync call...
```

Then **add a new Execute Command node** that generates PROJECT_MAP.md. Wire it as a **parallel branch** from Phase 4 Callback so it does NOT block the main data flow to Phase 5.

Wiring: Phase 4 Callback → [Main: Phase 5 Prepare Prompt, Branch: Phase 4 - Project Map]

The command should: list files in /home/node/projects/ and write to PROJECT_MAP.md. Use bash or Python.

## Fix 2: Phase 6 Extract Files

**Replace the entire Code node** with an Execute Command node. Same name, same position. Same wiring (Phase 6 Call LLM → Extract Files → Phase 6 Callback).

The command should:
1. Read the input JSON from stdin (contains `llmResponse`)
2. Extract `<file path="...">...</file>` tags from the LLM output
3. Create directories and write each file to /home/node/projects/
4. Auto-fix common issues in .ts files (.js imports → no extension, Zod .errors → .issues)
5. **Output the ORIGINAL input JSON merged with extraction results** (so Phase 6 Callback still gets llmResponse, callbackUrl, apiKey, etc.)

Use whatever language you want in the command (bash, Python, Node.js). The n8n worker container has bash, python3, and node available.

## Verification
After changes:
1. `grep -c "require.*fs\|require.*path" workflows/atom-13-phase-pipeline.json` → 0
2. `grep -c '\$(' workflows/atom-13-phase-pipeline.json` → 0 (or only in bash script context)
3. `python3 -m json.tool workflows/atom-13-phase-pipeline.json` → success (valid JSON)
4. Wiring correct: Phase 4 Callback → both Phase 5 and Project Map. Phase 6 LLM → Extract → Callback.
5. No data loss: Phase 5 receives full data (idea, apiKey, etc). Phase 6 Callback receives full data + extraction results.

Do NOT import or test. Just modify and verify the JSON file.
