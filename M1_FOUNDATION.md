# M1 START — Foundation Build

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `main`
**GitHub Token:** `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`

---

## STEP 0: Clone the Repo & Read Specs

Clone the repo to your workspace:
```
git clone https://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@github.com/idreessamih-ctrl/atom-n8n.git
```
Then READ these files before writing any code:
1. `KICKOFF_ATOM_N8N.md` — Overall mission
2. `ATOM_IDE_MASTER_SPECS.md` — 56 API routes, 14 DB tables, 13 phases
3. `TOOLING_AND_CONFIG.md` — Docker services, env vars, dependencies
4. `AGENTS.md` — Rules and stack

---

## STEP 1: Monorepo Setup

Create this directory structure:

```
atom-n8n/
├── apps/
│   ├── api/           # Hono API (Bun runtime)
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── routes/
│   │   │   ├── middleware/
│   │   │   └── lib/
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/           # React frontend
│       ├── src/
│       ├── package.json
│       ├── tsconfig.json
│       └── vite.config.ts
├── packages/
│   └── shared/        # Shared types/validation
│       ├── src/
│       ├── package.json
│       └── tsconfig.json
├── n8n/
│   └── workflows/     # n8n workflow JSON files
├── docker/
│   ├── docker-compose.yml
│   └── Dockerfile.api
├── .github/
│   └── workflows/
│       └── ci.yml
├── package.json       # Root workspace config
├── tsconfig.base.json
└── .env.example
```

---

## STEP 2: Docker Compose

Create `docker/docker-compose.yml` with these services:

| Service | Image | Port | Notes |
|---------|-------|------|-------|
| `postgres` | `postgres:15` | `5434:5432` | DB: atomuser/atompwd, DB: atomdb |
| `api` | Build from Dockerfile.api | `3001:3001` | Hono API on Bun |
| `n8n` | `n8nio/n8n:latest` | `5678:5678` | n8n workflow engine |
| `web` | Build from Dockerfile.web | `5173:5173` | React dev server or nginx |

Container name prefix: `atom_n8n_`
Database: `postgresql://atomuser:atompwd@postgres:5432/atomdb`

Postgres healthcheck: `pg_isready -U atomuser -d atomdb` (interval 10s, timeout 5s, retries 5)

---

## STEP 3: Database Schema (14 Tables)

Create `apps/api/src/lib/db-init.ts` that runs on startup. Use `CREATE TABLE IF NOT EXISTS` for ALL 14 tables. Use direct `pg` queries — NO Prisma, NO ORM.

**Tables to create (exact from ATOM_IDE_MASTER_SPECS.md):**

1. `system_settings` — key (PK VARCHAR), value (TEXT), updated_at
2. `workspaces` — id (SERIAL PK), name, description, config (JSONB), created_at, updated_at
3. `workflows` — id (SERIAL PK), workspace_id (FK→workspaces), title, idea, status, current_phase, total_phases, awaiting_approval_id, require_hitl, created_at, updated_at
4. `workflow_phases` — id (SERIAL PK), workflow_id (FK→workflows), phase_number, phase_name, phase_description, status, output, explanation (JSONB), agent_name, agent_icon, agent_color, agent_id, started_at, completed_at, created_at. UNIQUE INDEX on (workflow_id, phase_number)
5. `project_memory` — id (SERIAL PK), workspace_id (FK→workspaces), key, value, category, updated_at. UNIQUE(workspace_id, key)
6. `agents` — id (SERIAL PK), name, title, description, specialty, system_prompt, icon, color, usage_count, performance_score (DECIMAL), custom_token_budget, is_dynamic, created_at. Seed 17 static agents on first run.
7. `agent_collaborations` — id (SERIAL PK), agent_id_1 (FK→agents), agent_id_2 (FK→agents), weight. UNIQUE(agent_id_1, agent_id_2)
8. `schedules` — id (SERIAL PK), task, status, cron_expression, next_run, last_output, created_at
9. `project_secrets` — id (SERIAL PK), workspace_id (FK→workspaces), key_name, encrypted_value, description, service_name, expiry, created_at. UNIQUE INDEX on (workspace_id, key_name)
10. `roadmaps` — id (SERIAL PK), workspace_id (FK→workspaces UNIQUE), content (JSONB), locked, created_at, updated_at. UNIQUE INDEX on (workspace_id)
11. `activity_log` — id (SERIAL PK), host, username, command, exit_code, created_at. INDEX on created_at DESC
12. `monitor_alert_rules` — id (SERIAL PK), metric (CHECK: cpu/memory/disk), operator (CHECK: >/<), threshold (DECIMAL), label, created_at
13. `push_tokens` — id (SERIAL PK), token (UNIQUE), platform, created_at
14. `approvals` — id (SERIAL PK), workflow_id (FK→workflows), workspace_id (FK→workspaces), phase_number, phase_name, type, title, description, context, status, response, resolved_at, created_at

**Late migrations (ALTER TABLE):**
```
ALTER TABLE agents ADD COLUMN IF NOT EXISTS performance_score DECIMAL DEFAULT 0;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS custom_token_budget INTEGER DEFAULT 4000;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS is_dynamic BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS title VARCHAR(255);
ALTER TABLE agents ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE workflow_phases ADD COLUMN IF NOT EXISTS explanation JSONB;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS awaiting_approval_id INTEGER;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS require_hitl BOOLEAN DEFAULT false;
```

**Seed 17 agents on first run:**
Product Manager, Security Agent, QA Engineer, Cloud Architect, Frontend Developer, Backend Developer, Marketing Agent, Data Scientist, UX Designer, Mobile Developer, Hardware Engineer, Compliance Officer, DBA, SysAdmin, SRE, Scrum Master, Copywriter — all with `is_dynamic=false` and `system_prompt="You are an expert {name}."`

---

## STEP 4: Root Package Config

`package.json` at root with workspace config:
```json
{
  "name": "atom-n8n",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev:api": "cd apps/api && bun run dev",
    "dev:web": "cd apps/web && bun run dev",
    "typecheck": "bun run --cwd apps/api typecheck && bun run --cwd apps/web typecheck"
  }
}
```

`tsconfig.base.json` with strict mode:
```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitAny": true,
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

---

## STEP 5: Hono API Bootstrap

`apps/api/package.json`:
- Runtime: `hono`, `@hono/node-server`, `pg`, `dotenv`, `zod` (v4)
- Dev: `@types/pg`, `typescript`
- Scripts: `dev: "bun run --watch src/index.ts"`, `typecheck: "tsc --noEmit"`

`apps/api/src/index.ts`:
- Import and call db-init on startup
- Health check route `GET /health` returning `{ status: "ok", ts, db }` (db check via `SELECT 1`)
- CORS enabled
- Listen on port 3001

---

## STEP 6: CI/CD

`.github/workflows/ci.yml`:
- Trigger: push to main, PRs to main
- Jobs:
  1. `typecheck` — checkout, setup bun, install, `bun run typecheck`
  2. `build` — checkout, setup bun, install, docker build

---

## STEP 7: .env.example

```
DATABASE_URL=postgresql://atomuser:atompwd@localhost:5434/atomdb
API_PORT=3001
N8N_PORT=5678
ATOM_API_KEY=change-me-32-char-hex-key
```

---

## RULES (Non-Negotiable)

- ❌ NO Prisma. NO ORM. Direct `pg` queries only.
- ❌ NO `as any` TypeScript casts
- ❌ NO `DROP TABLE` or destructive operations
- ❌ NO placeholder `// TODO` comments — complete code only
- ❌ NO Domain-Hunt references. This is ATOM, not Domain-Hunt.
- ✅ Every commit must pass `bun run typecheck`
- ✅ UUID/VARCHAR(36) for PKs where specified, SERIAL otherwise (follow the spec)
- ✅ Container prefix: `atom_n8n_`
- ✅ Bun runtime (not Node.js)

---

## CHECKLIST — MARK EACH WHEN DONE

- [ ] Repo cloned and all spec files read
- [ ] Monorepo directory structure created
- [ ] `docker-compose.yml` with all 4 services
- [ ] `Dockerfile.api` for Bun/Hono
- [ ] All 14 CREATE TABLE statements (direct pg, no ORM)
- [ ] Seed 17 agents on first init
- [ ] Late ALTER TABLE migrations
- [ ] Hono API bootstrap (health endpoint, CORS, port 3001)
- [ ] Root workspace package.json + tsconfig.base.json
- [ ] `.github/workflows/ci.yml`
- [ ] `.env.example`
- [ ] All code committed and pushed to `idreessamih-ctrl/atom-n8n` main branch
- [ ] TypeScript passes strict mode typecheck

---

**DO NOT proceed to M2 until Hermes validates M1 is complete. Push everything. Report status here when done.**
