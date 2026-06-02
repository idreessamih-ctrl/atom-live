# AGY Build Constraints — Read Before Every Build Phase

> **⚠️ MANDATORY PRE-BUILD READ.** These constraints come from real failures.
> AGY must follow these exactly — no exceptions, no creativity, no "better ways."

---

## 1. ENVIRONMENT REALITY

### Containers
| Container | Base Image | Shell | Has curl? | Has bash? | Notes |
|---|---|---|---|---|---|
| `atom_app` | `node:20-slim` | `/bin/sh` | ✅ Yes | ✅ Yes | Node 20, use `fetch()` not axios |
| `atom_n8n` | `n8nio/n8n:latest` | `/bin/sh` | ❌ **NO** | ❌ **NO** | Alpine-based. `wget` only. No `bash`. |
| `atom_db` | `postgres:15` | `/bin/sh` | ❌ No | ❌ No | BusyBox tools |
| `atom_redis` | `redis:7-alpine` | `/bin/sh` | ❌ No | ❌ No | Alpine |

### Rules
- **NEVER use `curl` in n8n container** — it doesn't exist. Use `wget` with `-qO-`.
- **NEVER use `bash` in any container except `atom_app`.** Use `#!/bin/sh`.
- **NEVER use `echo` for JSON payloads in shell scripts.** Use `printf` or `cat <<'EOF'`.
- **JSON in shell: single-quote the entire string.** Never backslash-escape internal quotes.
- **All containers ship with `python3` — prefer Python for complex HTTP/JSON work.**

### API Service
- **Runtime**: Node 20 in Docker (`node:20-slim`)
- **HTTP client**: Built-in `fetch()` — NEVER import axios, got, request, etc.
- **No Prisma ORM.** Direct `pg` queries only. Use `import { pool } from './src/lib/pg.ts'` — static import, NOT dynamic.
- **Port**: 3000 internally, mapped to `${APP_PORT:-3001}` externally.

---

## 2. AUTH & SECRETS — NEVER HARDCODE

### Database
```
❌ postgresql://postgres:password@localhost:5432/db
✅ postgresql://${DB_USER}:${DB_PASS}@${DB_HOST}:${DB_PORT}/${DB_NAME}
```

### API Keys
- **DeepSeek API**: `STUDIO_OLLAMA_API_KEY` env var — NEVER hardcode `sk-...`
- **Atom API**: `ATOM_API_KEY` env var — NEVER hardcode `atom-secret-key`
- **GitHub tokens**: `GITHUB_TOKEN` env var — never in source files

### .env Pattern
- **NEVER** create `.env` with real secrets inside code.
- Copy from `.env.example` and document which vars to fill.
- All `.env` defaults must be `changeme` or empty — never real values.

### Secrets Manager
- Master key: `SECRETS_MASTER_KEY` env var
- Encrypted secrets file: `secrets.enc.env` (never decrypted in repo)
- Use `src/lib/secrets.ts` to decrypt at runtime

---

## 3. GIT WORKFLOW

### EVERY build phase MUST end with:
```sh
git add -A
git diff --cached --stat
git commit -m "M{N}: {what was built}"
git push origin master
```

### Commit Format
```
M{N}: {action} - {brief description}
```
Examples: `M1: scaffold API server with Express + pg`, `M10: fix n8n import — wget not curl`

### Branching
- **ALWAYS work on `master`** — no feature branches unless explicitly told.
- **Pull before pushing** if remote has advanced: `git pull --rebase origin master`

### Remote
```
origin = https://<token>@github.com/idreessamih-ctrl/atom-n8n.git
```

### ⚠️ Commit Diligence
- **Failure**: Agent sometimes writes all files correctly but exits without committing or pushing.
- **Rule**: Do not exit the workspace without completing `git add -A && git commit -m "..." && git push`. Always commit and push before exiting.

---

## 4. DOCKER RULES

### docker-compose.yml
- Container prefix: `atom_` (e.g., `atom_app`, `atom_db`, `atom_n8n`)
- Ports: always map external to avoid conflicts:
  - App: `3001:3000`
  - DB: `5434:5432`
  - n8n: `5678:5678`
  - Web: `5173:5173`
  - Redis: `6379:6379`
- **NEVER use `latest` tag in production.** Pin versions.
- **Healthchecks**: PostgreSQL and API must have healthchecks.
- **Depends on with condition**: `service_healthy` for Postgres.
- **Never put import/bootstrap scripts in container `command:` or `entrypoint:`.** Use one-shot host-run scripts instead. Containers start clean.

### Dockerfile
- Base: `node:20-slim` (NOT alpine — need glibc for some Node deps)
- Build stage → production stage (multi-stage)
- `.dockerignore`: `node_modules`, `.git`, `Dockerfile`, `*.md`
- **NEVER install `curl` via apk — bloat.** Use wget or Python.

---

## 5. KNOWN FAILURES — NEVER REPEAT

### M7: `as any` TypeScript escapes
- **❌ NEVER use `as any`** to silence TypeScript errors
- **❌ NEVER use `@ts-ignore` or `@ts-expect-error`**
- **✅ Fix the type properly.** If it's a real ambiguity, write a type guard.

### M7: SERIAL primary keys
- **❌ NEVER use `SERIAL`** — it's a PostgreSQL pseudo-type that breaks in tooling
- **✅ Use `INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY`**

### M9: Frontend port mismatch
- Vite dev server runs on `5173` — map to `5173:5173`
- **NEVER** hardcode `localhost:3000` in frontend API calls. Use env var `VITE_API_URL`.

### M10: curl in n8n container
- `curl: not found` — Alpine n8n image has no curl
- **Solution**: Use `wget -qO-` or rewrite import script in Python

### M10: Import script in container entrypoint
- Putting import scripts in `command:` causes restart loops
- **Solution**: Run one-time imports from the HOST after container is healthy

### SQL Injection (any phase)
- **❌ NEVER concatenate user input into SQL strings**
- **✅ Use parameterized queries**: `pool.query('SELECT * FROM t WHERE id = $1', [id])`

### Prisma (any phase)
- **❌ NEVER use Prisma ORM**
- **✅ Direct pg with parameterized queries**

### FIXME / TODO / HACK comments
- **❌ NEVER leave these in committed code**
- **✅ Fix it or file an issue**

### "Works on my machine" assumptions
- **❌ NEVER assume `localhost` resolves to the right container**
- **✅ Use Docker service names**: `db`, `redis`, `n8n` — not `localhost`

### Design Decision Paralysis (Option Picking Loops)
- **❌ NEVER ask the agent to pick between options A, B, C, or D.** The agent loops forever evaluating options and freezes up.
- **✅ The Fix**: An orchestrator or human must pick the approach and provide direct, explicit build instructions.
- **Rule**: If faced with design choices, do not try to choose. Request direct build instructions.

### Shell Redirects Are Fake
- **❌ DO NOT rely on command-line shell redirects like `> /tmp/log.txt 2>&1` to capture output.**
- **Why**: When launched, the agent redirects its own stdout/stderr to `/root/.gemini/antigravity-cli/log/cli-*.log`, leaving the shell redirect file empty.
- **✅ The Fix**: Real logs live in the gemini log directory. Use these files if stdout is missing.

---

## 6. NAMING & NAMESPACE

### Project identity
- **This project**: `atom-n8n` / `atom-live`
- **Domain**: atom-related, NOT domain-hunt
- **Never use**: domain-hunt, domainhunt, domain_hunt, DomainHunt in ANY file

### Container naming
- All containers: `atom_{service}` (atom_app, atom_db, atom_n8n, atom_redis, atom_web)
- Networks: default docker-compose network
- Volumes: `{service}_data` pattern

---

## 7. SPEC-DRIVEN BUILDS

### SPEC file format
Each build phase spec must include:
```markdown
# M{N}: {Title}
## What to Build
## Files to Create/Modify
## Environment Constraints (reference CONSTRAINTS.md)
## Acceptance Criteria
## Commit Message
```

### Pre-build checklist
- [ ] Read `CONSTRAINTS.md` entirely
- [ ] Read `AGENTS.md` for project conventions
- [ ] Check `docker-compose.yml` for port/config conflicts
- [ ] Read existing files before modifying

### ⚠️ Note on Instruction Delivery: Vibe Coding Works!
- **❌ AVOID complex, overly structured spec files with huge markdown tables and formal sections.** These cause the agent to freeze up, over-analyze, and loop forever without actually writing code.
- **✅ USE conversational, human-style prompts.** Conversational instructions are highly effective and get direct results. Vibe coding works!

## 8. N8N WORKFLOW EXPRESSION RULES (M12)

### ❌ NEVER use $('Node Name') cross-references in Code node jsCode
n8n v2.x execution engine crashes with `"Cannot read properties of undefined (reading 'node')"` when Code nodes reference other nodes by name (especially names with special chars like `:`, `/`).

```js
// ❌ BROKEN — n8n v2.x crashes
const data = $('Webhook: /atom-pipeline').first().json;
const prep = $('Phase 1 - Prepare Prompt').first().json;
```

### ✅ Use $input for data from the directly connected node
```js
// ✅ CORRECT
const data = $input.first().json;
```

### ✅ Pass ALL required data through the chain
Every node must include passthrough fields in its output so downstream nodes have what they need via `$input`:
```js
return {
  ...result,           // node-specific output
  idea: inputData.idea,         // passthrough
  apiKey: inputData.apiKey,     // passthrough
  model: inputData.model,       // passthrough
  callbackUrl: inputData.callbackUrl, // passthrough
  workflowId: inputData.workflowId    // passthrough
};
```

### Post-build checklist
- [ ] All acceptance criteria met
- [ ] No `as any`, no SERIAL, no Prisma, no FIXME/TODO
- [ ] No hardcoded secrets
- [ ] SQL all parameterized
- [ ] **No `require('fs')` or `require('path')` in any Code node** (Section 9)
- [ ] **No Code nodes with 2 output wires** — use parallel-branch-from-upstream instead (Section 10)
- [ ] **Every Execute Command node reads stdin + merges results** (Section 11)
- [ ] Git committed + pushed
- [ ] Containers start healthy

---

## 9. N8N CODE NODE SANDBOX — NO NODE.JS MODULES (M17)

### ❌ NEVER use `require()` in n8n Code nodes
n8n runs JavaScript Code nodes in a sandboxed VM (`isolated-vm`). Node.js built-in modules are **forbidden**:
```
❌ const fs = require('fs')         → "Module 'fs' is disallowed"
❌ const path = require('path')     → "Module 'path' is disallowed"
❌ require('child_process')         → DISALLOWED
❌ require('os')                    → DISALLOWED
❌ require('crypto')                → DISALLOWED
```
**The ONLY available module is `this.helpers.httpRequest()`** for HTTP calls.

### ❌ File I/O → Execute Command nodes are DEAD!
- **NEVER use Execute Command nodes** to write files, run git, or compile TypeScript inside n8n.
- **✅ Solution**: Use **HTTP Request nodes** to call the new **File Ops Service** on port 3099.

### ✅ HTTP calls in Code nodes → Use helpers
```js
const res = await this.helpers.httpRequest({
  method: 'POST',
  url: 'https://api.deepseek.com/v1/chat/completions',
  headers: { 'Content-Type': 'application/json' },
  body: { model: 'deepseek-chat', messages: [...] }
});
```

### The M17 Lesson
AGY's M15 spec told it to use `require('fs')` in Code nodes → **this was WRONG**. Any spec that uses `require()` in n8n Code nodes is invalid. Since Execute Command nodes are also dead in newer n8n versions, the only way to do File I/O and operations now is using the File Ops Service on port 3099.

---

## 10. N8N PARALLEL OUTPUT RULES (M18)

### ❌ Code nodes only output to main[0] by default
When a Code node has two output wires (main[0] and main[1]):
- **Code nodes** default to single output on main[0] only
- `main[1]` never receives data → n8n waits forever → **pipeline hangs**
- The multi-array return `return [[{...}], [{...}]]` may crash n8n's sandbox

### ✅ Solution: Rewire as HTTP Request parallel branch
Instead of hacking Code node multi-output:
1. Use an **HTTP Request** node (calling the File Ops Service) as the parallel branch
2. Wire it **directly** from the preceding Call LLM node (NOT from the Code node)
3. Both branches independently receive the LLM output
4. No Code node needs to output to two wires

```
CORRECT (M18 fix):
  Phase 4 - Call LLM ──→ Phase 4 - Callback (Code node, main[0])
                    └──→ Phase 4 - Project Map (HTTP Request, parallel branch)

WRONG (what AGY built, what hangs):
  Phase 4 - Call LLM → Phase 4 - Callback ──main[0]──→ Phase 5
                                         └─main[1]──→ Phase 4 - Project Map
                                         ↑ main[1] NEVER gets data → HANGS
```

### The M18 Lesson
If a spec tells AGY to wire two outputs from a single Code node, AGY must use the "rewire as parallel branch from upstream" pattern instead. Never rely on Code node multi-output.

---

## 11. LEGACY: EXECUTE COMMAND NODE PASSTHROUGH (M17)

> [!WARNING]
> Execute Command nodes are completely dead and disabled in n8n v2.22.5.
> All pipeline file, git, and compilation operations are now handled via HTTP Request nodes calling the **File Ops Service** on port 3099.
> This section is kept for historical context only.

---

## 12. N8N OPERATIONAL BUGS — M23/M24 Discoveries

These are NOT workflow bugs. They are n8n runtime/setup bugs that AGY will encounter when deploying. Documented so AGY can self-heal them.

### 12.1 Execute Command node DEPRECATED & REMOVED in n8n v2.22.5

**Symptom**: `"Unrecognized node type: n8n-nodes-base.executeCommand"` on import
**Root cause**: n8n completely removed this node in v2.22.5.
**Fix**: NEVER use Execute Command nodes. Replaced entirely by HTTP Request nodes calling the File Ops Service on port 3099, or Code nodes for simple sandboxed tasks.

### 12.2 Webhook 404 after import — missing activeVersionId

**Symptom**: Webhook returns `404 Not Found` or `"Active version not found"`
**Root cause**: `workflow_entity.activeVersionId` is NULL after import. n8n requires this field to serve webhooks.
**Fix** (Python, on HOST):
```python
import sqlite3
db = sqlite3.connect("/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite")
wf_id = 'wf_3d0a70dbe279b99673'
cur = db.execute("SELECT versionId FROM workflow_entity WHERE id = ?", (wf_id,))
ver = cur.fetchone()[0]
db.execute("UPDATE workflow_entity SET active = 1, activeVersionId = ? WHERE id = ?", (ver, wf_id))
db.execute("UPDATE workflow_published_version SET publishedVersionId = ? WHERE workflowId = ?", (ver, wf_id))
db.commit()
# Then restart n8n
```
**Never**: Assume webhooks work after `n8n import:workflow`. Always fix the DB and restart.

### 12.3 Webhook 404 — webhook_entity table empty

**Symptom**: Webhook returns 404 even after activeVersionId fix
**Root cause**: `webhook_entity` table has no rows. n8n's import sometimes fails to register webhooks when old nodes aren't recognized.
**Fix**: Insert the webhook manually:
```python
db.execute("DELETE FROM webhook_entity WHERE workflowId = ?", (wf_id,))
db.execute("INSERT INTO webhook_entity (workflowId, webhookPath, method, node, pathLength) VALUES (?, 'atom-pipeline', 'POST', 'Webhook: /atom-pipeline', 14)", (wf_id,))
db.commit()
```

### 12.4 SQLITE_READONLY after docker cp

**Symptom**: n8n crashes with `SQLITE_READONLY: attempt to write a readonly database`
**Root cause**: `docker cp` sets file ownership to root, but n8n runs as node user (UID 1000).
**Fix**: After ANY `docker cp` of the database:
```bash
chown 1000:1000 /var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite
docker restart atom_n8n
```
**Never**: Edit the DB without fixing permissions. If n8n is running, stop it first.

### 12.5 Network mismatch after container recreate

**Symptom**: Container fails to start: `network atom_network not found`
**Root cause**: The container was created with a custom network that doesn't exist. Use the docker-compose network.
**Fix**: Use `--network atomn8n_default` when running manually, or use docker-compose.
```bash
docker run -d --name atom_n8n --network atomn8n_default -p 5678:5678 \
  -v atomn8n_n8n_data:/home/node/.n8n \
  -e N8N_HOST=109.199.106.147 -e N8N_PORT=5678 -e N8N_PROTOCOL=http \
  -e WEBHOOK_URL=http://109.199.106.147:5678/ \
  -e N8N_ENCRYPTION_KEY=atom-n8n-deepseek-2026-key-01 \
  n8nio/n8n:latest
```

### 12.6 Shell pipe `INPUT=$(cat)` hangs on large input

**Symptom**: Execute Command nodes never complete (even on n8n versions that support them)
**Root cause**: Shell pipe `INPUT=$(cat)` can't handle large JSON from upstream LLM output (em dashes, unicode).
**Fix**: Use Node.js scripts that read stdin properly with buffered JSON parsing:
```javascript
// Write to temp file, then execute
cat << 'EOF' > /tmp/script.js
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  input += chunk;
  try {
    const data = JSON.parse(input);
    process.stdin.pause();
    executeLogic(data);
  } catch (e) {}
});
function executeLogic(data) {
  // ... work ...
  console.log(JSON.stringify(data));
  process.exit(0);
}
EOF
node /tmp/script.js
```
**Never**: Use `INPUT=$(cat)` or shell pipes for JSON. Always use Node.js/Python with proper stdin buffering.

### 12.7 The full post-import activation checklist

After EVERY `n8n import:workflow`, run these steps:
1. `docker cp ... atom_n8n:/tmp/workflow.json`
2. `docker exec atom_n8n n8n import:workflow --input=/tmp/workflow.json`
3. Fix `activeVersionId` in SQLite (see 12.2)
4. Fix `webhook_entity` in SQLite (see 12.3)
5. Fix DB permissions (see 12.4)
6. `docker restart atom_n8n`
7. Wait 15 seconds
8. `curl -X POST http://109.199.106.147:5678/webhook/atom-pipeline ...` → expect `{"status":"accepted"}`

---

## 13. FILE OPS SERVICE (PORT 3099)

To perform file operations, git commands, and compilation checks without using Execute Command nodes inside n8n, a dedicated **file-ops service** runs on the host at port **3099**.

### Details
- **Path to service code**: `/opt/data/atom-live/file-ops-service/server.js`
- **Endpoints**:
  - `POST /save-files`: To save files to the filesystem.
  - `POST /git-push`: To run git add/commit/push operations.
  - `POST /compile-check`: To trigger a compilation check (e.g. `tsc --noEmit`).
  - `GET /list-files`: To list files in the project.

### Pipeline Architecture
- All file, git, and compile operations in the n8n pipeline must be executed via **HTTP Request nodes** invoking this service on port 3099.
- **NEVER** attempt to run shell scripts, git commands, or write files directly inside n8n itself.
