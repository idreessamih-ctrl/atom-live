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

### ✅ File I/O → Use Execute Command nodes
When you need to read/write files, run git, or compile TypeScript, use **Execute Command** nodes:
```bash
# Execute Command nodes have FULL Node.js, Python, bash, git, npm, npx
cd /home/node/projects && npm install && npx tsc --noEmit
```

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
AGY's M15 spec told it to use `require('fs')` in Code nodes → **this was WRONG**. Any spec that uses `require()` in n8n Code nodes is invalid. Execute Command nodes are the correct place for file I/O, compilers, and git.

---

## 10. N8N PARALLEL OUTPUT RULES (M18)

### ❌ Code nodes only output to main[0] by default
When a Code node has two output wires (main[0] and main[1]):
- **Code nodes** default to single output on main[0] only
- `main[1]` never receives data → n8n waits forever → **pipeline hangs**
- The multi-array return `return [[{...}], [{...}]]` may crash n8n's sandbox

### ✅ Solution: Rewire as Execute Command parallel branch
Instead of hacking Code node multi-output:
1. Use an **Execute Command** node as the parallel branch
2. Wire it **directly** from the preceding Call LLM node (NOT from the Code node)
3. Both branches independently receive the LLM output
4. No Code node needs to output to two wires

```
CORRECT (M18 fix):
  Phase 4 - Call LLM ──→ Phase 4 - Callback (Code node, main[0])
                    └──→ Phase 4 - Project Map (Execute Command, parallel branch)

WRONG (what AGY built, what hangs):
  Phase 4 - Call LLM → Phase 4 - Callback ──main[0]──→ Phase 5
                                         └─main[1]──→ Phase 4 - Project Map
                                         ↑ main[1] NEVER gets data → HANGS
```

### The M18 Lesson
If a spec tells AGY to wire two outputs from a single Code node, AGY must use the "rewire as parallel branch from upstream" pattern instead. Never rely on Code node multi-output.

---

## 11. EXECUTE COMMAND NODE PASSTHROUGH (M17)

### ❌ Execute Command nodes do NOT auto-passthrough
Unlike Code nodes (which merge `$input` data), Execute Command nodes only output their **own stdout**. Upstream data (callbackUrl, apiKey, idea, model, workflowId) is LOST to downstream nodes.

### ✅ Must merge stdin with results
Every Execute Command must:
1. Read the input JSON from **stdin**
2. Do its work
3. **Merge results back into the original input** JSON
4. Output the **merged** JSON

```python
# Template for all Execute Command nodes
import json, sys

# 1. READ stdin (upstream data)
data = json.load(sys.stdin)

# 2. DO WORK
# ... file extraction, git push, compilation ...

# 3. MERGE results back in
data['filesWritten'] = count
data['verificationResult'] = result

# 4. OUTPUT merged JSON
print(json.dumps(data))
```

### Verification checklist for every Execute Command node:
- [ ] Reads stdin JSON
- [ ] Preserves all upstream fields (callbackUrl, apiKey, idea, model, workflowId)
- [ ] Adds its own output fields
- [ ] Prints merged JSON to stdout
- [ ] Downstream nodes can still access `$input.first().json.callbackUrl`
