# AGY — Decision Required: Replace Removed Execute Command Nodes

## Context (READ FIRST)

The 13-phase pipeline **runs successfully** — all 13 phases complete with real DeepSeek LLM output. 
API key `sk-7829f5d543304105b265b984a846065b` works.

**However**, 4 Execute Command nodes were removed because n8n v2.22.5 deprecated them.
These nodes handled **real file/git/exec operations** — not LLM calls. They are:

| Phase | Node Name | What It Did | Current State |
|-------|-----------|-------------|---------------|
| 4 | Project Map | List generated project files | REMOVED — skipped |
| 6 | Extract Files | Save generated code files to disk | REMOVED — code only lives in callback |
| 11 | GitHub Push | `git init → commit → push` to GitHub | REMOVED — skipped |
| 13 | Execute/Verify | `npm install → tsc → npm start` compile check | REMOVED — skipped |

Without these, the pipeline generates LLM text but **never writes files, never pushes to GitHub, never verifies compilation**.

---

## THE DECISION: You Choose The Approach

Below are 4 viable approaches. **Pick one** (or combine them). You have full autonomy — just document your choice.

### Option A: External HTTP Microservice (Recommended)

A small Node.js/Express service running on the host (outside n8n). n8n calls it via HTTP. 
It has full filesystem + git access. Clean separation.

**Pros:** Full fs/git access, runs anywhere, easy to debug, n8n stays pure HTTP
**Cons:** Another service to maintain, needs port/startup
**Effort:** Write ~100 lines of Node.js, add to docker-compose or run standalone
**Files affected:** Add `file-ops-service/` directory with server.js + package.json

### Option B: Code Nodes with n8n Binary Data API

Replace Execute Command nodes with Code nodes that use `this.helpers.binaryToBuffer()` 
and `this.helpers.prepareBinaryData()`. n8n Code node sandbox bans `require('fs')` but 
the binary data API works in-memory. For git operations: n8n container has NO git binary.

**Pros:** No external service, all in n8n, no new infrastructure
**Cons:** Binary data is in-memory (large files = memory), NO git available in n8n container for Phase 11, no compilation tools for Phase 13
**Effort:** Edit 4 nodes in workflow JSON to use binary data API
**Blockers:** Phase 11 (git push) and Phase 13 (compile check) CANNOT work in n8n container — no git, no npm, no tsc

### Option C: Hybrid — Code Nodes for file ops + HTTP to host for git/compile

Phases 4 & 6: Use Code nodes with binary data API (in-memory file handling within n8n)
Phases 11 & 13: n8n sends HTTP POST to a small endpoint on the host that runs git/compile

**Pros:** Balances simplicity vs capability, only need host endpoint for the 2 phases that actually need OS-level tools
**Cons:** Two different mechanisms to maintain, phase 6 code needs to get from n8n memory to host disk for git
**Effort:** 2 Code node edits + small host script for git/compile

### Option D: Docker Exec Bridge

n8n container mounts the Docker socket (`/var/run/docker.sock`) and uses `docker exec` 
to run commands in the `atom_app` container. The app container has Node, git, npm.

**Pros:** One mechanism for everything, app container has all tools
**Cons:** Docker socket access = security risk (container breakout), n8n container needs docker CLI installed, complex setup
**Effort:** Install docker CLI in n8n container, mount socket, rewrite all 4 nodes as Docker Exec

---

## Your Environment

```
Host: 109.199.106.147
n8n container: n8nio/n8n:latest (Alpine, no bash, no curl, no git, no npm)
app container: node:20-slim (has bash, curl, git possible, npm, node)
n8n runs on port 5678
API runs on port 3001
```

Path on host where generated projects should live: `/opt/data/atom-live/generated/`

---

## What To Do

1. **Read** CONSTRAINTS.md first (especially Sections 8-12)
2. **Read** ALL_BUGS.md to see what's been fixed before
3. **Choose** your approach from Options A-D (or invent your own)
4. **Document** your choice at the top of the commit message
5. **Implement** all 4 missing operations
6. **Test** by triggering the pipeline with:
   ```bash
   curl -X POST http://localhost:5678/webhook/atom-pipeline \
     -H "Content-Type: application/json" \
     -d '{"idea":"Build a task manager API with Express and PostgreSQL","apiKey":"sk-7829f5d543304105b265b984a846065b","model":"deepseek-chat","repoName":"test-agy-ops","callbackUrl":"http://api:3001/api/orchestrator/n8n/run-phase"}'
   ```
7. **Commit** as `M24: {your approach} - implement file/git/verify operations`
8. **Push** to `idreessamih-ctrl/atom-n8n`

---

## Quality Gates

- [ ] Phase 4: Project files listed in callback output
- [ ] Phase 6: Code files written to `/opt/data/atom-live/generated/{project-name}/`
- [ ] Phase 11: Project pushed to GitHub repo (visible at github.com/idreessamih-ctrl/{repoName})
- [ ] Phase 13: Compilation check runs and reports success/failure
- [ ] No broken nodes — pipeline completes all 13 phases
- [ ] CONSTRAINTS.md updated with new operational notes

---

## Remember

- **Template literals** for userPrompt (backticks + ${}) — NOT string concatenation
- **timeout: 60000** on all httpRequest calls
- **No require('fs')** in Code nodes
- **No Execute Command nodes** — they don't exist in n8n v2.22.5
- **Test before committing** — trigger the pipeline and verify

**You decide the approach. Implement it. Test it. Commit it.**
