# Atom-n8n Pipeline Remediation Report — Deep Research
# Source: Gemini Deep Research (user-provided)
# Date: 2026-06-05

## EXECUTIVE SUMMARY
atom-n8n pipeline currently scores 4.73/7. Root cause: MiniMax M3 misconfiguration
(temp=0 kills MoE routing diversity), context rot across 15 phases, zero deterministic
verification, and impossible deployment topology. Fixes below are ranked by impact/effort.

---

## PRIORITY 1: Model Parameter Recalibration (Immediate, No Architecture Changes)

In n8n HTTP Request nodes → Ollama API:

| Parameter | Current | Fix | Why |
|-----------|---------|-----|-----|
| temperature | 0.0 | **1.0** | MoE routing needs diversity; 0.0 forces "abandoned impl" path |
| top_p | not set | **0.95** | Nucleus sampling — safe boundary on high temp |
| top_k | not set | **40** | Restricts candidate pool for syntax stability |
| max_tokens | 5000 | **16384** | 2-5 full files need this; 5000 triggers self-truncation |
| reasoning_split | false | **true** | Hidden CoT planning before code output |

Ollama env (on host):
- OLLAMA_LOAD_TIMEOUT=120000000  (disable timeout — M3 is 456B params)
- OLLAMA_KEEP_ALIVE=24h          (keep weights in VRAM across all 15 phases)

## PRIORITY 2: System Prompt Refactoring (Phase 6 Core Implementation)

Replace current Phase 6 prompt with constrained template:

```
SYSTEM ROLE: You are an elite TypeScript and Hono Architect in an isolated CI/CD pipeline.
Generate complete, production-ready logic from the State Document.

CONSTRAINTS:
- FRAMEWORK: TypeScript + Hono ONLY. No Rust, Python, or other stack.
- DEPENDENCY ALLOWLIST: Only use packages explicitly in the pre-approved package.json below.
  Do NOT import axios, react-hot-toast, or any unlisted package.
- SECURITY: Hallucinating unauthorized packages causes catastrophic system failure.

EXECUTION RULES:
- Output ONLY raw code. No markdown, no explanations.
- NO placeholders: no // TODO, // implement later, or pass statements.
- Every function must contain exhaustive execution logic.
- Export ALL required entry points for AST parser validation.
```

## PRIORITY 3: New Phase 6.5 — AST Static Analysis Gate

Insert Execute Command node AFTER Phase 6, BEFORE Phase 7.

Runs TypeScript Compiler API to detect:
- // TODO markers → instant fail
- Functions with body < 20 chars → instant fail
- Missing required exports (e.g., 'app') → instant fail
- No implemented logic → instant fail

On failure → route BACK to Phase 6 with specific AST error injected into prompt.
This loop prevents half-finished code from reaching deploy phases.

See Section 4.1 of full report for reference implementation code.

## PRIORITY 4: Phase 13 Overhaul — Iterative Critic Loop

Kill the current 175-char LLM self-evaluation.

Replace with:
1. Run `npm install && npm run test` in sandbox
2. If tests fail: feed stderr + stack trace to Critic LLM
3. Critic outputs diagnostic + fix directive → loop back to Phase 6
4. Repeat until pass OR max_iterations=3 exhausted

CRITIC SYSTEM PROMPT:
```
You are a Staff QA Engineer. The previous attempt failed tests.
Analyze the stack trace and stderr. Identify the specific logical flaw,
syntax error, or missing import. Formulate a concise directive for the
Code Editor agent. Do NOT write corrected code — only diagnose and target files.
```

## PRIORITY 5: Deployment Topology — Ephemeral Sandboxes

Phase 14 currently fails because API container lacks docker compose binary.

Three options (ranked by security):
- A) Socket mount (EASY but DANGEROUS — do NOT do this)
- B) Remote Docker host via SSH (MODERATE — DOCKER_HOST=ssh://build-server)
- C) Ephemeral sandbox API like E2B/Sandbox0 (INDUSTRY STANDARD — full isolation)

Recommended: Option C. Flow:
1. n8n HTTP node → Sandbox API: create ephemeral env
2. Push codebase to sandbox workspace
3. Sandbox runs `docker compose up --build -d`
4. Stream logs back to n8n
5. On completion/failure: destroy microVM

---

## KEY ARCHITECTURE INSIGHT: Context Engineering (4 Pillars)

Current: 15 phases linearly appended → context rot, model confusion, Phase 6 abandonment.

Fix:
- **WRITE**: Phase 5 outputs definitive State Document (singular source of truth)
- **SELECT**: Phase 6 only receives specific needed files (DB schema from Phase 3, not whole transcript)
- **COMPRESS**: Auto-compact old history into dense facts, preserving file paths and decisions
- **ISOLATE**: Each Phase 6 invocation gets FRESH context window with system prompt + State Document only

---

## COMPARATIVE BENCHMARKS (SWE-bench Verified)

| Framework | Score | Verification | Abandonment Mitigation |
|-----------|-------|-------------|----------------------|
| OpenHands | 68.4% | Critic Model, TD Learning | Best-of-K reranking, feedback loops |
| MetaGPT | 46.67% | Role reviews | Planner/Editor/Executor decomposition |
| Devin | 45.8% | Linux sandbox, auto-fix | Visual+terminal test loop before PR |
| SWE-agent | 12.5% | Bash/Python action space | Discrete subprocess actions |
| **atom-n8n** | **~47% est.** | **LLM self-eval (broken)** | **None — abandonment is default** |

---

## IMPLEMENTATION ORDER (highest quality gain per effort)

1. Change M3 params (temp=1.0, top_p=0.95, max_tokens=16384) — 30 min
2. Replace Phase 6 system prompt — 15 min
3. Add Phase 6.5 AST gate — 2 hours
4. Overhaul Phase 13 to Critic loop — 4 hours
5. Ephemeral sandbox deployment — 1 day

Total estimated effort: ~2 days to 7/7
