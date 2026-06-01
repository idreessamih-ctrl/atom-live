# M8: N8N 13-NODE PIPELINE + FULL API LAYER

**From:** Hermes (CTO)
**To:** Antigravity Agent
**Date:** May 31, 2026
**Priority:** CRITICAL — this is the soul of the project

---

## Overview

Build the **actual n8n workflow** (13 visual nodes that run AI pipelines) and the **full API layer** (all 56 routes). Without these, the orchestrator and frontend are empty shells.

---

## Part 1: The 13-Node n8n Pipeline Workflow

### Architecture

```
Webhook Trigger (receive { idea, workflowId, apiKey, model, callbackUrl })
  │
  ├─[1] Phase 1: Discovery ──── HTTP Request → LLM → research + PRD
  │     └─ callback: { phaseNumber: 1, status: "complete", output: {...} }
  │
  ├─[2] Phase 2: Architecture ─ HTTP Request → LLM → C4 system design
  │     └─ callback: { phaseNumber: 2, status: "complete", output: {...} }
  │
  ├─[3] Phase 3: Schema ─────── HTTP Request → LLM → DB schema + migrations
  │     └─ callback: { phaseNumber: 3, status: "complete", output: {...} }
  │
  ├─[4] Phase 4: API Routes ─── HTTP Request → LLM → REST endpoints
  │     └─ callback: { phaseNumber: 4, status: "complete", output: {...} }
  │
  ├─[5] Phase 5: Middleware ─── HTTP Request → LLM → auth, validation
  │     └─ callback: { phaseNumber: 5, status: "complete", output: {...} }
  │
  ├─[6] Phase 6: Frontend ───── HTTP Request → LLM → React components
  │     └─ callback: { phaseNumber: 6, status: "complete", output: {...} }
  │     └─ HITL approval required here
  │
  ├─[7] Phase 7: Styling ────── HTTP Request → LLM → Tailwind CSS
  │     └─ callback: { phaseNumber: 7, status: "complete", output: {...} }
  │
  ├─[8] Phase 8: Testing ────── HTTP Request → LLM → unit + integration tests
  │     └─ callback: { phaseNumber: 8, status: "complete", output: {...} }
  │
  ├─[9] Phase 9: Documentation ─ HTTP Request → LLM → README, API docs
  │     └─ callback: { phaseNumber: 9, status: "complete", output: {...} }
  │
  ├─[10] Phase 10: Docker ───── HTTP Request → LLM → Dockerfile, compose
  │     └─ callback: { phaseNumber: 10, status: "complete", output: {...} }
  │
  ├─[11] Phase 11: CI/CD ────── HTTP Request → LLM → GitHub Actions
  │     └─ callback: { phaseNumber: 11, status: "complete", output: {...} }
  │
  ├─[12] Phase 12: Security ─── HTTP Request → LLM → secrets, CORS, HTTPS
  │     └─ callback: { phaseNumber: 12, status: "complete", output: {...} }
  │
  └─[13] Phase 13: Verify ───── Execute Command → build + typecheck
        └─ callback: { phaseNumber: 13, status: "complete", output: {...} }
```

### Each Phase Node (template)

Every node does the same thing with different prompts:

```javascript
// Code node — runs before each HTTP Request
const phaseNumber = 1; // 1-13
const phaseName = "Discovery";
const systemPrompt = `You are the ${phaseName} specialist agent...`; // from PHASE_PROMPTS.md
const userPrompt = `Analyze this project idea: ${$json.body.idea}`;

// Pass to next node
return {
  phaseNumber,
  phaseName,
  systemPrompt,
  userPrompt,
  apiKey: $json.body.apiKey,
  model: $json.body.model || "deepseek-v3",
  callbackUrl: $json.body.callbackUrl,
};
```

```
// HTTP Request node — calls LLM API
POST https://api.deepseek.com/v1/chat/completions
Headers: Authorization: Bearer {{ $json.apiKey }}
Body: {
  "model": "{{ $json.model }}",
  "messages": [
    {"role": "system", "content": "{{ $json.systemPrompt }}"},
    {"role": "user", "content": "{{ $json.userPrompt }}"}
  ]
}
```

```
// Code node — after LLM response, calls callback
const llmOutput = $input.first().json.choices[0].message.content;

// POST callback to orchestrator
const callbackRes = await fetch($json.callbackUrl, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${$json.apiKey}`,
  },
  body: JSON.stringify({
    workflowId: $json.body.workflowId,
    phaseNumber: $json.phaseNumber,
    phaseName: $json.phaseName,
    status: "completed",
    output: JSON.stringify({ result: llmOutput }),
  }),
});

return await callbackRes.json();
```

### Deliverables

1. **`/apps/n8n/workflows/atom-13-phase-pipeline.json`** — Complete n8n workflow JSON
   - 1 Webhook trigger node
   - 13 phase groups (each: Code → HTTP Request → Code callback)
   - Error handling on every node (if LLM fails, callback with `status: "failed"`)
   - Use n8n expressions `{{ $json.field }}` not hardcoded values

2. **`/apps/n8n/import-workflow.sh`** — Script to auto-import workflow on n8n startup
   ```bash
   #!/bin/bash
   # Wait for n8n to be ready
   until curl -s http://localhost:5678/healthz; do sleep 2; done
   # Import workflow via n8n REST API
   curl -X POST http://localhost:5678/rest/workflows \
     -H "Content-Type: application/json" \
     -d @/workflows/atom-13-phase-pipeline.json
   ```

3. **Update `docker-compose.yml`** — Mount workflow and run import script on n8n startup

---

## Part 2: Full API Layer — All 56 Routes

### Route Groups to Build

All routes live under `/apps/api/src/routes/`. Use Hono (Bun). Direct `pg` queries. Zod v4 validation (`.issues` not `.errors`).

#### 1. Orchestrator Routes (`/api/orchestrator/`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/workflows` | Create new pipeline workflow |
| GET | `/workflows` | List all workflows (filter by workspaceId) |
| GET | `/workflows/:id` | Get workflow detail + phases |
| DELETE | `/workflows/:id` | Delete workflow |
| POST | `/workflows/:id/run` | Trigger pipeline execution |
| GET | `/workflows/:id/phases` | Get all phases for workflow |
| GET | `/phases/:id` | Get single phase detail |
| PATCH | `/phases/:id` | Update phase status/output |
| POST | `/n8n/run-phase` | Callback endpoint from n8n nodes |
| GET | `/n8n/poll-status/:workflowId` | SSE stream of phase progress |

#### 2. Agent Routes (`/api/agents/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | List all 17 agents |
| POST | `/` | Register new agent definition |
| GET | `/:id` | Get agent detail |
| PATCH | `/:id` | Update agent config |
| DELETE | `/:id` | Remove agent |
| POST | `/match` | Find best agent for task (agent router) |

#### 3. Memory Routes (`/api/memory/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/workspace/:wsId` | Get all memory entries for workspace |
| POST | `/workspace/:wsId` | Write memory entry (UPSERT) |
| GET | `/workspace/:wsId/:key` | Get specific memory key |
| DELETE | `/workspace/:wsId/:key` | Delete memory key |
| GET | `/workspace/:wsId/project-map` | Get PROJECT_MAP.md content |

#### 4. Approval Routes (`/api/approvals/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | List pending approvals |
| POST | `/` | Create approval request |
| GET | `/:id` | Get approval detail |
| POST | `/:id/approve` | Approve (HITL) |
| POST | `/:id/reject` | Reject with reason |

#### 5. Secrets Routes (`/api/secrets/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/workspace/:wsId` | List secret keys (not values) |
| POST | `/workspace/:wsId` | Set encrypted secret |
| DELETE | `/workspace/:wsId/:key` | Delete secret |
| POST | `/workspace/:wsId/:key/reveal` | Decrypt and return value |

#### 6. Workspace Routes (`/api/workspaces/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | List workspaces |
| POST | `/` | Create workspace |
| GET | `/:id` | Get workspace detail |
| PATCH | `/:id` | Update workspace settings |
| DELETE | `/:id` | Delete workspace |

#### 7. Pipeline Trigger (Webhook)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/webhook/atom-pipeline` | External webhook to trigger n8n pipeline |

### Route Implementation Rules

1. **Every route** uses `authMiddleware` (already built in M6)
2. **Validation** with Zod v4 `z.object({...})` → `.parse()` → `.issues`
3. **Database** via `import { pool } from '../lib/pg'` → `pool.query()`
4. **Error handling** with try/catch → `c.json({ error: message }, status)`
5. **TypeScript** interfaces for all request/response types in `../types.ts`
6. **No `as any`**, no placeholders, no Prisma

### DB Tables (verify these exist from M1):

```sql
-- These should already exist. If any are missing, create them.
workflows (id UUID PK, workspace_id UUID, name TEXT, description TEXT, status TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ)
workflow_phases (id UUID PK, workflow_id UUID FK, phase_number INT, phase_name TEXT, status TEXT, output JSONB, started_at TIMESTAMPTZ, completed_at TIMESTAMPTZ)
agents (id UUID PK, name TEXT, description TEXT, system_prompt TEXT, tools JSONB, created_at TIMESTAMPTZ)
project_memory (id UUID PK, workspace_id UUID, key TEXT, value JSONB, updated_at TIMESTAMPTZ, UNIQUE(workspace_id, key))
approvals (id UUID PK, workflow_id UUID, phase_number INT, type TEXT, status TEXT, requested_by TEXT, created_at TIMESTAMPTZ)
project_secrets (id UUID PK, workspace_id UUID, key TEXT, encrypted_value TEXT, created_at TIMESTAMPTZ, UNIQUE(workspace_id, key))
workspaces (id UUID PK, name TEXT, description TEXT, settings JSONB, created_at TIMESTAMPTZ)
```

---

## Part 3: Integration & Verification

### Auto-Import Flow

1. n8n container starts → waits for healthcheck
2. `import-workflow.sh` runs → POST workflow JSON to n8n REST API
3. n8n activates the workflow → webhook URL becomes live
4. API's `/webhook/atom-pipeline` proxies to n8n webhook URL

### E2E Test After Building

Run this curl to verify the full pipeline:

```bash
curl -X POST http://localhost:3001/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer atom-secret-key" \
  -d '{
    "idea": "Build a URL shortener",
    "workflowId": "test-001",
    "workspaceId": "ws-test",
    "apiKey": "sk-test",
    "model": "deepseek-v3",
    "callbackUrl": "http://api:3001/api/orchestrator/n8n/run-phase"
  }'
```

Expected: Pipeline triggers, all 13 phases run sequentially, each phase calls back with output.

---

## Build Order

```
1. Create /apps/n8n/workflows/atom-13-phase-pipeline.json
2. Create /apps/n8n/import-workflow.sh  
3. Update docker-compose.yml for n8n workflow mount + import
4. Build orchestrator routes (10 routes)
5. Build agent routes (6 routes)
6. Build memory routes (5 routes)
7. Build approval routes (5 routes)
8. Build secrets routes (4 routes)
9. Build workspace routes (5 routes)
10. Build webhook trigger route (1 route)
11. Wire all routes into /apps/api/src/index.ts
12. docker compose build && docker compose up -d
13. Run E2E test — full 13-phase pipeline execution
```

---

## Success Criteria

- [ ] `atom-13-phase-pipeline.json` is valid n8n workflow JSON
- [ ] Workflow auto-imports on n8n startup
- [ ] All 36+ new API routes respond correctly
- [ ] `/webhook/atom-pipeline` triggers n8n workflow
- [ ] Each phase calls back to `/api/orchestrator/n8n/run-phase`
- [ ] SSE streaming shows real-time phase progress
- [ ] Typecheck passes: `cd /tmp/atom-build && bun run typecheck`
- [ ] Zero `as any`, zero placeholders, zero Prisma

---

## Non-Negotiable Rules (Same as Always)

- ❌ No Prisma. No ORM. Direct `pg` queries only.
- ❌ No `as any` TypeScript casts
- ❌ No `DROP TABLE` or destructive operations
- ❌ No placeholder TODOs
- ❌ No Domain-Hunt references
- ✅ UUID/VARCHAR(36) primary keys (never SERIAL)
- ✅ Zod v4 validation (`.issues` not `.errors`)
- ✅ Every route authenticated via existing auth middleware
- ✅ Commit and push each completed section

---

**This is the core of the project. Build it completely. Hermes validates.** 🚀
