# Fix One Character — Backtick Breaks Phase 6

Hey AGY. The execution engine fix works — nodes run now. But Phase 6 crashes immediately with:

```
SyntaxError: Unexpected token '/'
```

## The Problem

In `workflows/atom-13-phase-pipeline.json`, the Phase 6 Prepare Prompt has this line:

```
If file A imports from `./B`, file B MUST be generated.
```

The backtick in \`./B\` is INSIDE a JavaScript template literal (the systemPrompt uses backtick strings). The inner backtick closes the template literal prematurely and JavaScript crashes.

## The Fix

Replace `\`./B\`` with just `./B` (no backticks). One change. One character fix.

**Open** workflows/atom-13-phase-pipeline.json  
**Find:** `from \`./B\``  
**Replace with:** `from ./B`  

That's it. Nothing else changes.

## PROOF REQUIRED

After the fix:
```bash
grep -c 'from ./B' workflows/atom-13-phase-pipeline.json
```
Must show 1.

Then import into n8n, trigger the pipeline, and show the execution status.

## COMMIT
```
git add -A && git commit -m "M26c: fix backtick in Phase 6 prompt causing SyntaxError" && git push origin master
```
