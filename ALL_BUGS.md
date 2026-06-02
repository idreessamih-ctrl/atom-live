# ALL KNOWN BUGS — Read before every fix

> ⚠️ Every bug here was found in production. Do not repeat these.

---

## BUG 1: Phase 2+ Prepare Prompt userPrompt SyntaxError
**Status**: ✅ FIXED (commit 15b5833)
**Symptom**: `SyntaxError: Invalid or unexpected token` when concatenating LLM output
**Root cause**: `prevPhaseContext` contains LLM output with em dashes/unicode. String concatenation (`+`) breaks.
**Fix**: Use template literals: `` `text ${var}` `` never `'text ' + var`

---

## BUG 2: Call LLM httpRequest timeout
**Status**: ✅ FIXED (commit 9c82ef6)
**Symptom**: Phase 1 Call LLM hangs forever
**Root cause**: No `timeout` set on `this.helpers.httpRequest()`
**Fix**: Add `timeout: 60000` to all 13 Call LLM nodes

---

## BUG 3: Execute Command `INPUT=$(cat)` hangs
**Status**: ✅ FIXED (commit 793d636, M23)
**Symptom**: Phase 4 Project Map never completes
**Root cause**: Shell pipe `INPUT=$(cat)` blocks on large JSON input (em dashes, unicode chars)
**Fix**: Rewrite as Node.js script with buffered stdin + JSON.parse (see CONSTRAINTS.md 12.6)

---

## BUG 4: Execute Command nodes DEPRECATED in n8n v2.22.5
**Status**: ✅ FIXED (commit 22c3eca, M24)
**Symptom**: `"Unrecognized node type: n8n-nodes-base.executeCommand"` on import
**Root cause**: n8n removed Execute Command in v2.x. Files exist but node is disabled.
**Fix**: Remove ALL Execute Command nodes. Core 13-phase LLM chain works without them.

---

## BUG 5: Webhook 404 — activeVersionId NULL
**Status**: ✅ FIXED (manual DB fix)
**Symptom**: `"Active version not found for workflow"` or 404 on webhook
**Root cause**: `workflow_entity.activeVersionId` is NULL after import
**Fix**: Set activeVersionId to match versionId (see CONSTRAINTS.md 12.2)

---

## BUG 6: Webhook 404 — webhook_entity empty
**Status**: ✅ FIXED (manual DB fix)
**Symptom**: 404 persists even after activeVersionId fix
**Root cause**: n8n import fails to register webhook when old nodes aren't recognized
**Fix**: Insert webhook_entity row manually (see CONSTRAINTS.md 12.3)

---

## BUG 7: SQLITE_READONLY after docker cp
**Status**: ✅ FIXED (manual fix)
**Symptom**: n8n crash loop: `SQLITE_READONLY: attempt to write a readonly database`
**Root cause**: `docker cp` sets DB file ownership to root (n8n runs as UID 1000)
**Fix**: `chown 1000:1000` on the DB file, then restart (see CONSTRAINTS.md 12.4)

---

## BUG 8: Container network mismatch
**Status**: ✅ FIXED
**Symptom**: `network atom_network not found` — container won't start
**Root cause**: Container created with wrong network name
**Fix**: Use `--network atomn8n_default` (see CONSTRAINTS.md 12.5)

---

## BUG 9: DeepSeek API key 401 — key rotation
**Status**: 🔄 ONGOING
**Symptom**: All Call LLM nodes return `401 Unauthorized`
**Root cause**: DeepSeek API keys expire or get rate-limited
**Fix**: Supply fresh API key in webhook body. Keys to test: `sk-7829f5d543304105b265b984a846065b`
**Note**: API key comes from webhook body, NOT from environment variable

---

## BUG 10: Infinite Evaluation Loop / Freeze on Structured Spec Files
**Status**: ✅ FIXED (Process rule, M25)
**Symptom**: Agent freezes, analyzes endlessly, or loops when choosing between design options A, B, C, D.
**Root cause**: Structured specs with complex tables/formal sections cause cognitive overload and analysis paralysis.
**Fix**: Use conversational human-style prompts (Vibe Coding). Design decisions must be explicitly picked by a human or external orchestrator, providing direct build instructions to the agent.

---

## BUG 11: Execute Command Nodes Deprecated & Removed in n8n v2.22.5
**Status**: ✅ FIXED (M25)
**Symptom**: Pipeline import crashes with unrecognized node type errors.
**Root cause**: n8n v2.22.5 and above completely disabled/removed Execute Command nodes.
**Fix**: Use HTTP Request nodes calling the **File Ops Service** on port 3099 or Code nodes. Never use Execute Command.

---

## BUG 12: Empty Log Redirection / Fake Shell Redirects
**Status**: ✅ FIXED (M25)
**Symptom**: Standard shell redirects like `> /tmp/log.txt 2>&1` produce empty or missing files.
**Root cause**: The agent CLI redirects its own stdout/stderr to `/root/.gemini/antigravity-cli/log/cli-*.log`.
**Fix**: Real logs live in the gemini log directory; do not rely on local file redirects.

---

## BUG 13: Exiting Session Without Committing / Dirty Repo
**Status**: ✅ FIXED (M25)
**Symptom**: Agent writes all files correctly but exits the session without committing/pushing.
**Root cause**: Missing explicit execution of the git commit/push flow before terminating.
**Fix**: Explicitly run `git add -A && git commit -m '...' && git push` at the very end of the work phase.

---

## THE POST-IMPORT CHECKLIST (for AGY)
After EVERY `n8n import:workflow`:
1. Fix activeVersionId → set to current versionId
2. Fix publishedVersionId → match activeVersionId
3. Fix webhook_entity → insert row for atom-pipeline POST
4. Fix DB permissions → chown 1000:1000
5. Restart n8n → docker restart atom_n8n
6. Test webhook → curl POST → expect `{"status":"accepted"}`
