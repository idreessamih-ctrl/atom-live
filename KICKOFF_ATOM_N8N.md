# 🚀 KICKOFF: ATOM n8n — Fresh Build

**From:** Hermes (CTO)
**To:** Antigravity Agent
**Date:** May 31, 2026
**Project Board:** https://github.com/users/idreessamih-ctrl/projects/1

---

## Mission

Rebuild the entire ATOM IDE platform — but replace the custom pipeline code with **n8n visual workflows**.

**Same logic. Same features. Same 13-phase AI pipeline.** Different engine.

---

## GitHub

- **Repo:** `https://github.com/idreessamih-ctrl/atom-n8n`
- **Token:** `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`
- **Branch:** `main`
- **CI/CD:** Commits to main → auto-deploy to Contabo VPS

### Repo Contents (Your Blueprint)

The repo has 10 files (~127 KB) — EVERYTHING you need:

| File | Size | What It Contains |
|------|------|-----------------|
| `ATOM_IDE_MASTER_SPECS.md` | 60 KB | 56 API routes, 14 DB tables, 13 phases, Docker Compose |
| `PHASE_PROMPTS.md` | 28 KB | Exact LLM prompts per phase, the "secret sauce" |
| `TOOLING_AND_CONFIG.md` | 12 KB | Docker services, env vars, dependencies, model providers |
| `AGENT_DEFINITIONS.md` | 12 KB | 17 AI agents with specialties, 25 tools |
| `ROADMAP.md` | 3 KB | n8n-adapted development roadmap |
| `CTO_DIRECTIVE.md` | 2 KB | Your orders |

**⚠️ READ THESE FIRST before writing a single line of code.**

---

## The Big Difference: n8n Instead of Custom Pipeline

| ATOM IDE (old) | ATOM n8n (new) |
|---|---|
| `pipeline.ts` — 2,134 lines of TypeScript | n8n workflow JSON — 13 visual nodes |
| Hatchet for orchestration | n8n built-in execution |
| BullMQ/Redis queues | n8n internal queue |
| Manual retry logic in code | n8n error branches + retry nodes |
| LLM calls via `askAI()` | n8n HTTP/Code nodes calling LLM API |
| File extraction via regex | n8n Code nodes for extraction |
| Docker sandboxes via pipeline code | n8n Execute Command / Docker nodes |

---

## What STAYS THE SAME

- ✅ All 56 API routes (Hono instead of Express)
- ✅ All 14 database tables (exact same schema, direct pg queries)
- ✅ All 13 pipeline phases (Discovery → Verify)
- ✅ All LLM prompts (exact same wording from PHASE_PROMPTS.md)
- ✅ Auth (cookie + Bearer token)
- ✅ SSE streaming, WebSocket terminal
- ✅ HITL approval flow
- ✅ Frontend components (React, same structure)
- ✅ Docker deployment (same stack, add n8n service)

---

## The 13-Phase n8n Workflow

Each phase is an n8n node. The workflow triggers via webhook:

```json
POST /webhook/atom-pipeline
{
  "idea": "Build a SaaS dashboard",
  "workflowId": 1,
  "workspaceId": "ws_abc",
  "apiUrl": "http://api:3001",
  "apiKey": "atom-secret-key",
  "model": "deepseek-v3",
  "callbackUrl": "http://api:3001/api/orchestrator/n8n/run-phase"
}
```

Nodes execute sequentially:
1. **Discovery** → Research + PRD
2. **Research** → Market feasibility
3. **Architecture** → C4 system design
4. **Data** → Schema + ORM
5. **Frontend** → UI/UX spec (skipped if backend-only)
6. **Implementation** → Full codebase generation
7. **QA & Security** → Tests + threat model
8. **API Docs** → OpenAPI specs
9. **DevOps** → Docker + CI/CD configs
10. **Handover** → Runbook + Jest tests
11. **GitHub** → Create repo + commit + push
12. **Deploy** → Deploy to Contabo VPS
13. **Verify** → Build, typecheck, sandbox test

Each phase calls `callbackUrl` with `{ phaseNumber, status, output }`.

---

## Mandatory Build Order (No Skipping)

```
M1 — Foundation        → Monorepo + Docker + DB + CI
M2 — API Layer         → All 56 routes in Hono (Bun)
M3 — n8n Workflow      → 13-node pipeline JSON + auto-import
M4 — Frontend          → React + Vite + all components
M5 — Integration       → E2E tests, full stack verification
```

Each milestone must:
- Exist as code in the repo
- Pass `npm run typecheck` / `bun run typecheck`
- Be committed and pushed to GitHub

---

## Technical Stack (From TOOLING_AND_CONFIG.md)

- **Runtime:** Bun (not Node.js — faster, built-in TypeScript)
- **Framework:** Hono (not Express — lighter, Bun-native)
- **Database:** PostgreSQL 15, direct `pg` queries (NO Prisma, NO ORM)
- **Workflow:** n8n (self-hosted in Docker)
- **Frontend:** React 19 + Vite 6 + TailwindCSS 4
- **AI:** DeepSeek V3 (via OpenRouter/SiliconFlow), Ollama (local dev)
- **Auth:** Cookie + Bearer token, AES-256-CBC secrets encryption
- **Real-time:** SSE (Server-Sent Events), WebSocket (terminal)
- **CI/CD:** GitHub Actions → Contabo VPS

---

## Database Schema (14 Tables)

Direct from ATOM_IDE_MASTER_SPECS.md — use `CREATE TABLE IF NOT EXISTS`:

1. `system_settings` — key/value config
2. `workspaces` — project containers
3. `workflows` — pipeline definitions
4. `workflow_phases` — phase state tracking
5. `project_memory` — scoped key/value memory
6. `agents` — 17 AI agent definitions
7. `agent_collaborations` — agent pairing weights
8. `schedules` — cron task definitions
9. `project_secrets` — encrypted secrets
10. `roadmaps` — JSON roadmaps per workspace
11. `activity_log` — shell command audit
12. `monitor_alert_rules` — metric alerts
13. `push_tokens` — notification tokens
14. `approvals` — HITL approval requests

---

## First Task for You

1. **Read the repo** — Clone `idreessamih-ctrl/atom-n8n`, read all 10 files
2. **Start M1** — Set up monorepo with Bun, Hono, React, n8n, PostgreSQL
3. **Create Docker Compose** — All services (api, web, n8n, postgres)
4. **Create DB migration** — All 14 tables as `CREATE TABLE IF NOT EXISTS`
5. **Set up CI** — GitHub Actions for typecheck + build
6. **Commit and push** — Mark M1 items as done

---

## Non-Negotiable Rules

- ❌ No Prisma. No ORM. Direct `pg` queries only.
- ❌ No `as any` TypeScript casts
- ❌ No `DROP TABLE` or destructive operations
- ❌ No placeholder comments like `// TODO: implement` — output complete code
- ❌ No Domain-Hunt references — this is ATOM, not Domain-Hunt
- ✅ Every commit must pass typecheck
- ✅ XML `<file path="...">` tag format for generated files (not markdown blocks)
- ✅ UUID/VARCHAR(36) primary keys (never SERIAL)
- ✅ Zod v4 validation (`.issues` not `.errors`)
- ✅ Hermes validates every milestone before marking complete

---

**Go build it. Start with `git clone`. Read the specs. Then M1.** 🚀
