# M20: Fix Phase 4 Parallel Wiring — Code Node 2-Output Hang

## Issue
Phase 4 Call LLM (n8n-nodes-base.code) outputs to 2 wires simultaneously:
- Phase 4 Callback
- Phase 4 Project Map

This violates CONSTRAINTS.md Section 10: "Code nodes CANNOT output to 2 wires (causes pipeline hang)."
Result: Pipeline freezes after Phase 4 completes. Phase 5 Prepare Prompt runs but Phase 5 Call LLM never starts.

## Fix
Rewire Phase 4 from parallel to serial:
- Phase 4 Call LLM → Phase 4 Callback ONLY (remove Project Map connection)
- Phase 4 Callback → Phase 4 Project Map → Phase 5 Prepare Prompt

New flow:
```
Phase 4 Call LLM → Phase 4 Callback → Phase 4 Project Map → Phase 5 Prepare Prompt
```

## Implementation
Edit workflows/atom-13-phase-pipeline.json:

1. **connections["Phase 4 - Call LLM"]["main"][0]**: Change from 2 targets to 1 — keep only Phase 4 Callback, remove Project Map
2. **connections["Phase 4 - Callback"]["main"][0]**: Change target from "Phase 5 - Prepare Prompt" to "Phase 4 - Project Map"
3. **connections["Phase 4 - Project Map"]["main"][0]**: Add connection to "Phase 5 - Prepare Prompt" (type: main, index: 0)

## Verify
- grep -c "Phase 4 - Call LLM" shows only 1 target in connections
- Phase 4 - Project Map connects TO Phase 5 - Prepare Prompt
- Phase 4 - Callback connects TO Phase 4 - Project Map
- JSON is valid

## Commit
git add -A && git commit -m 'M20: fix Phase 4 parallel wiring — serial Project Map after Callback' && git push origin master

BUILD NOW.
