# Universal Agent IDE — Enterprise AI Pipeline Roadmap

> **Status:** Active Implementation
> **Objective:** Transition Universal Agent IDE into a fully autonomous, production-ready AI-driven engineering pipeline.

## Strategic Gaps Closed (The "1000% Confidence" Checklist)

1.  **The Context Drift Gap**: Handled via `PROJECT_MAP.md` injected into the prompt.
2.  **The Environment Secrets Gap**: Handled by an automated Environment Manager syncing variables securely.
3.  **The "Lazy AI" Code Gap**: Handled by strict Token Budgeting, DeepSeek/Mistral specific system locks, and the Execution Engine Addendum enforcing complete file output without placeholders.
4.  **The Infinite Loop Gap (NEW)**: Circuit breakers in the error-recovery loop. If an agent fails to fix a build error 3 times, it halts and triggers a Human-In-The-Loop (HITL) gate instead of burning tokens and database connections endlessly.
5.  **The Data Destruction Gap (NEW)**: Schema changes are strictly `ON CONFLICT DO NOTHING` or `ALTER TABLE ADD COLUMN IF NOT EXISTS`. Agents are explicitly forbidden from executing `DROP TABLE` or destructive dataset alterations in production.
6.  **The Sync Drift Gap (NEW)**: Webhooks and pre-run checksum validations to ensure the DB state of the codebase perfectly matches the GitHub `main` branch before any AI pipeline spins up. 

---

## Phase 1: Database & Core Orchestration Setup
- [x] **DB Schema**: Add `workflows`, `workflow_phases`, `project_memory`, `agents`, `approvals` tables to `src/lib/pg.ts`.
- [x] **Orchestrator Backend**: Implement the background worker logic in `server.ts` to power the 10-phase sequential execution (with DB state tracking, idempotency, and retry blocks).
- [x] **API Routes**: Create Express routes (`POST /api/orchestrator/workflows`, `GET /api/orchestrator/workflows/:id`) for the frontend to trigger and poll pipeline state.

## Phase 2: Agent Architecture & Memory Protocol
- [x] **Agent Router**: Implement `findBestAgent()` matching logic to ensure specialized system prompts are injected.
- [x] **LLM Gateway**: Connect API formats and build the formatting layer (English Lock, Integrity Prompts, JSON phase explanations).
- [x] **Memory System**: Implement `PROJECT_MAP.md` sync mechanisms and `project_memory` UPSERT logic.

## Phase 3: Frontend Integration & Pipeline UI
- [x] **Roadmap/Queue view**: Upgrade `Dashboard.tsx` or create `RoadmapView.tsx` to visually track the execution of the 10 phases in real-time.
- [x] **Chat-to-Pipeline Link**: Wire `ChatInterface.tsx` so "Plan/Power" requests can dispatch entire workflows instead of singular answers.
- [x] **HITL (Human-in-the-Loop) UI**: A dedicated approval screen in the frontend for Phase 6 review and manual Code Auto-Commit approvals.

## Phase 4: Environment & Secrets Manager Expansion
- [x] **Secure Storage**: Mechanisms for agents to securely request and load necessary 3rd party API keys without hardcoding them (using PostgreSQL system_settings and project_memory).
- [x] **Deploy Webhook**: Link the pipeline's completed state to the GitHub Actions deploy logic ensuring `.env` matches what the pipeline expects.

---
*This roadmap is living memory. As the AI generates and modifies the environment, this file will self-update to reflect current state.*
