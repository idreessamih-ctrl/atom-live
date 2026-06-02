# AGY AUTONOMOUS LOOP: Fix n8n 13-Phase Pipeline Until All Pass

## GOAL
Make the Atom 13-Phase n8n pipeline work end-to-end. All 13 phases must complete without errors.

## YOUR JOB
Run this loop until all 13 phases succeed:
1. TRIGGER the pipeline via webhook
2. CHECK execution status (query SQLite DB)
3. FIX any failures found
4. RE-DEPLOY the fixed workflow
5. REPEAT until all 13 phases pass

You are running UNATTENDED. No human will answer questions. Make decisions and fix bugs autonomously.

---

## SETUP: How to trigger the pipeline

```bash
# The webhook URL is http://109.199.106.147:5678/webhook/atom-pipeline
# Use wget inside the n8n container or curl from the host:

curl -s -X POST http://109.199.106.147:5678/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -d '{"idea": "Build a todo app with React frontend and Node.js backend with PostgreSQL database. Features: user auth, CRUD todos, categories, due dates, search, responsive design.", "apiKey": "sk-330e2b71c7c8441cb8178a3a8917897a"}'
```

The webhook returns `{"status":"accepted","message":"Pipeline started"}`.

## SETUP: How to check execution status

The n8n container has NO sqlite3 binary. Use Python to query the DB:

```bash
# Check latest execution
docker exec atom_n8n python3 -c "
import sqlite3, json
db = sqlite3.connect('/home/node/.n8n/database.sqlite')
cur = db.execute('SELECT id, status, startedAt, stoppedAt FROM execution_entity ORDER BY id DESC LIMIT 1')
row = cur.fetchone()
print(json.dumps({'id': row[0], 'status': row[1], 'startedAt': row[2], 'stoppedAt': row[3]}))
db.close()
"

# Get execution data (to see logs/errors) for execution ID N
docker exec atom_n8n python3 -c "
import sqlite3
db = sqlite3.connect('/home/node/.n8n/database.sqlite')
cur = db.execute('SELECT data FROM execution_entity WHERE id=?', (N,))
row = cur.fetchone()
if row: print(row[0])
db.close()
" 2>&1 | python3 -m json.tool
```

## SETUP: How to re-deploy the fixed workflow

```bash
# 1. Copy fixed JSON to n8n container
docker cp workflows/atom-13-phase-pipeline.json atom_n8n:/tmp/workflow.json

# 2. Import (overwrites existing workflow with same name)
docker exec atom_n8n n8n import:workflow --input=/tmp/workflow.json

# 3. Verify import
docker exec atom_n8n n8n list:workflow
```

## SETUP: Project structure

- Repo: /root/.hermes/atom-live/ (this is your working directory)
- Workflow file: workflows/atom-13-phase-pipeline.json
- CONSTRAINTS.md: ALL rules you must follow (READ IT FIRST)
- AGENTS.md: project conventions
- Remote: https://github.com/idreessamih-ctrl/atom-n8n.git

---

## THE 13 PHASES (What they do)

Phase 1: Discovery — Read idea → generate PRD (Product Requirements Doc)
Phase 2: PRD Generation — Refine PRD with market research
Phase 3: Architecture — Design system architecture (C4 model)
Phase 4: Project Map — Extract file tree from architecture output
Phase 5: Data Engineering — Design database schema
Phase 6: API Design — Design REST API endpoints
Phase 7: Frontend Architecture — Design React component tree + state
Phase 8: DevOps — Design deployment, Docker, CI/CD
Phase 9: Security — Security audit of the design
Phase 10: Testing — Test strategy and test cases
Phase 11: Documentation — Generate docs from all previous phases
Phase 12: Code Generation — Generate actual code files from all designs
Phase 13: Final Review — Review everything, generate summary

Each phase has 5 nodes:
1. Prepare Prompt (Code node) — builds the LLM prompt
2. Call LLM (Code node) — calls DeepSeek API
3. Callback (Code node) — sends results back to Atom API
4. Execute Command (Exec node) — file operations, git, compilation
5. Contradiction Check (Code node, some phases) — validates output

---

## KNOWN BUG PATTERNS (Fix these when you see them)

### Bug 1: Execute Command hangs on `INPUT=$(cat)`
**Symptom**: Phase 4 "Project Map" or any Execute Command never completes
**Root cause**: `INPUT=$(cat)` pipe can't handle large upstream JSON
**Fix**: Change from shell pipe to Node.js or Python that reads stdin properly:
```python
import json, sys
data = json.load(sys.stdin)
# ... do work ...
print(json.dumps(data))
```

### Bug 2: 401 Unauthorized from DeepSeek
**Symptom**: Call LLM returns 401
**Fix**: The apiKey comes from webhook body — make sure it's `sk-330e2b71c7c8441cb8178a3a8917897a`

### Bug 3: SyntaxError in Prepare Prompt
**Symptom**: Code node crashes with "Invalid or unexpected token"
**Root cause**: String concatenation with LLM output containing special chars
**Fix**: Use template literals: `` `text ${var} text` `` not `'text ' + var + ' text'`

### Bug 4: Downstream nodes miss data
**Symptom**: Phase N+1 gets empty/undefined fields
**Root cause**: Execute Command nodes don't auto-passthrough
**Fix**: Every Execute Command must merge its results with the original input JSON

### Bug 5: require('fs') in Code node
**Symptom**: "Module 'fs' is disallowed"
**Fix**: Move file I/O to Execute Command nodes

### Bug 6: $('Node Name') cross-reference crash
**Symptom**: "Cannot read properties of undefined"
**Fix**: Always use `$input.first().json` — never `$('Node Name')`

---

## RULES

1. **READ CONSTRAINTS.md BEFORE EVERY FIX** — it documents all previous failures
2. Edit ONLY `workflows/atom-13-phase-pipeline.json`
3. Commit EVERY fix: `git add -A && git commit -m "M{N}: fix {what}" && git push origin master`
4. If the same bug happens 3 times, add it to CONSTRAINTS.md
5. **NEVER use `curl` in n8n container** — use `wget -qO-` or Python
6. **All Execute Command scripts must be Python** (n8n container has Python, not bash)
7. Maximum 20 loops — if not all passing by then, report what's still broken

---

## SUCCESS CRITERIA
The pipeline execution status shows "success" and ALL 13 phases' nodes have executed (you'll see node results for phases 1-13 in the execution data).

## START NOW
Read CONSTRAINTS.md, then begin Loop 1.
