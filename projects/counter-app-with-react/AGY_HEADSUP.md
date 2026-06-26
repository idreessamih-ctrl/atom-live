# AGY Heads-Up: Counter App Pipeline Audit + M3 Model Behavior

## WHAT HAPPENED
Ran atom-n8n workflow f48ca7a4 through all 15 phases using MiniMax M3 via Ollama Cloud.
App is live at http://counter-app-with-react.109.199.106.147.nip.io — but only because I manually wrote the missing entry points.

## LIVE APP STACK
- Backend: Hono + TypeScript, port 3000, in-memory store (no real DB)
- Frontend: React + Vite + Tailwind, served as static files by nginx
- Nginx: /etc/nginx/sites-enabled/counter-app (regex API routing)
- Watchdog: PID on remote, polls /health every 30s, auto-restarts backend if down

## PHASE AUDIT (7-star scale)

| # | Phase | Score | Why |
|---|-------|-------|-----|
| 1 | PRD | 6/7 | Good detail, minor gaps |
| 2 | Research | 7/7 | Excellent |
| 3 | Architecture | 6/7 | Solid, minor stack mismatch |
| 4 | Data Eng | 6/7 | Entities + pool correct |
| 5 | Frontend UX | 6/7 | Good planning |
| 6 | Core Impl | 4/7 | MISSING server.ts, routes, controllers — only entities generated |
| 6.5 | Frontend React | 4/7 | MISSING App.tsx, main.tsx — only client.ts (broken deps) |
| 7 | QA | 6/7 | Good test plan, no actual tests |
| 8 | API Docs | 6/7 | Complete endpoints documented |
| 9 | DevOps | 5/7 | Dockerfile has port 3116 (should be 3000) |
| 10 | Handover | 4/7 | Shallow, test stubs empty |
| 11 | GitHub | 2/7 | FAILED — tool not in compiled dist, no GITHUB_TOKEN |
| 12 | Deploy | 6/7 | Hallucinated Rust/Axum in docs (stack is TS/Hono) |
| 13 | Verification | 2/7 | 175 chars only, no real test run |
| 14 | Auto-Deploy | 1/7 | Claimed "deployed" but 502 returned |

**AVERAGE: 4.73/7 — DOES NOT MEET 7★ BAR**

## WHAT M3 DID WELL
- Documentation phases (1-5, 7-9) are detailed and accurate
- Entity classes, DB pool, TypeScript types — all correct
- Architecture decisions are sound
- When it outputs, quality is high

## WHAT M3 FAILED AT
- ABANDONS implementation midway — generates scaffolding (entities, types, pool) then marks phase "complete" without entry points
- HALLUCINATES tech stack — phase 12 doc says "Rust + Axum" when actual code is TypeScript + Hono
- CLAIMS COMPLETION falsely — phase 13 (verification) is 175 chars of filler, phase 14 says "deployed" but nothing worked
- LEAKS CJK characters — had to add sanitizeText() in llm-gateway.js to strip them
- LEAVES TRAILING MARKERS — `]]>`, `<|im_end|>`, `[[TOOL_CALL` in outputs, now sanitized
- BROKEN DEPENDENCIES — frontend client.ts imports axios/react-hot-toast but package.json doesn't include them

## WHAT I HAD TO WRITE MANUALLY
1. server.ts (3438 bytes) — Hono app with counter CRUD, stats, history, auth stub
2. App.tsx — React counter UI with +/−/reset using fetch()
3. main.tsx — ReactDOM entry point
4. Nginx config — regex pattern `^/(counter|auth|health|api)(/.*)?$` to separate API from SPA

## BUGS FOUND AND FIXED
1. Nginx 301 redirect on /counter — fixed location pattern
2. SPA fallback caught unknown API paths → 200 on /nonexistent — fixed with proper regex ordering
3. Backend onError swallowed all error details — patched to include message + stack
4. PATCH 500 on step=0 — clamped min to 1

## E2E RESULTS: 16/20 passed (5.67/7)
4 failures are TEST BUGS (shell escape in script, counter carry-over), not server bugs.

## PATCHES IN CONTAINER (EPHEMERAL — LOST ON REBUILD)
- /app/apps/api/dist/lib/llm-gateway.js — sanitizeText() strips CJK + markers
- /app/apps/api/dist/lib/workflow-executor.js — try/catch around docker/nginx commands
- MUST recompile from source or re-patch after container rebuild

## WHAT'S MISSING FOR 7/7
1. Persistent database (currently in-memory, state lost on restart)
2. Real authentication (currently 501 Not Implemented)
3. Real test files (M3 generated stubs but no actual tests)
4. GitHub repo creation (tool not in compiled dist, no GITHUB_TOKEN env)
5. CI/CD pipeline (M3 hallucinated Rust/cargo commands for TS project)
6. Error handling hardening
7. Working docker compose (binary not available inside API container)
8. Frontend tests (Playwright/Cypress stubs)

## M3 PARAMETERS USED
- provider: openai-compatible → Ollama Cloud
- model: minimax-m3
- temperature: 0 (OFFICIAL docs say 1.0, top_p=0.95, top_k=40)
- max_tokens: 5000 (sweet spot — 4000 starves, 8192 times out)
- Hard cap on Ollama Cloud: 16,384 tokens per Gemini research

## KNOWN M3 BEHAVIOR PER GEMINI RESEARCH
- Sparse MoE architecture with MiniMax Sparse Attention (MSA)
- 1M context window theoretically, but stalls on long-horizon tasks
- 3x pricing above 512K tokens
- Known failure modes: infinite terminal loops, CJK leaks, hallucinated stacks, abandoned implementations
- Recommended: temp=1.0, max_tokens=8192 with 45min timeouts
