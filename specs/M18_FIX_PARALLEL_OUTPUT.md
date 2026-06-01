# M18: Fix Parallel Output — Phase 4 Callback Must Feed Both Branches

## Problem

Execution hangs at webhook trigger. Phase 4 Callback is wired as:
- `main[0]` → Phase 5
- `main[1]` → Phase 4 Project Map

n8n Code nodes output to `main[0]` only by default. `main[1]` never receives data → n8n waits forever for the dead branch → pipeline hangs forever.

## What You Must Fix

Phase 4 Callback Code node must output data to BOTH outputs so both downstream branches receive items and the pipeline doesn't hang.

Options available to you (you decide which is cleanest):
1. Return an array from the Code node: `return [itemForMain0, itemForMain1]` — first element goes to main[0], second to main[1]
2. Rewire: move Project Map to a different position in the pipeline
3. Any other approach that achieves the goal

## Goal

Pipeline must complete all 13 phases without hanging. Phase 4 Project Map must execute and generate the PROJECT_MAP.md file. Phase 6 Extract Files must execute and write code files to disk.

## Rules (same as always)

- NO `require('fs')`, `require('path')`, or ANY Node.js modules in Code nodes
- File I/O ONLY via Execute Command nodes
- Execute Command nodes: read stdin JSON, merge results back into input, output merged JSON
- 0 cross-references (`$()`), use `$input.first().json`

## Steps

1. Read the workflow JSON: `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json`
2. Understand the current wiring around Phase 4
3. Fix Phase 4 Callback Code node to output to BOTH main[0] and main[1]
4. Verify valid JSON, correct wiring, 43 nodes
5. Commit and push: `git add -A && git commit -m "M18: fix parallel output - Phase 4 Callback feeds both branches" && git push origin master`

BUILD NOW. NO questions. NO testing.
