# M14 — Inject Old Atom IDE Prompt Templates into n8n Pipeline

## Root Cause

The current n8n pipeline uses generic, minimal prompts for all 13 phases:

```javascript
systemPrompt: `You are the ${phaseName} specialist agent. Provide a professional, deep, and complete specification, implementation, or verification guide for this project phase.`
userPrompt: `Analyze and construct the ${phaseName} phase for the project: ${idea}. Build on previous phase results.`
```

The old Atom IDE pipeline (in `/root/.hermes/atom-live/src/lib/pipeline.ts` and `workflowData.ts`) had deeply domain-specific prompts with:
- **Specific role assignments** (Staff Product Manager, Principal Solutions Architect, Lead Security Engineer)
- **Detailed quality gates** ("Output fails if: any `any` types, unhandled promises")
- **Framework-specific instructions** (Hono vs Express, SQLite vs PG, Drizzle vs raw SQL)
- **Output format requirements** (`<file>` tags for code generation)
- **Phase-specific constraints** (C4 Modeling, STRIDE security, WCAG accessibility)

Result: The new pipeline produces documentation, not code. The old pipeline produced actual TypeScript files, compiled them, and verified them.

## Fix

Rewrite the `jsCode` in all 13 "Prepare Prompt" Code nodes in `/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json` (bind-mounted to `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json` on host).

**CRITICAL: The source of truth for the old prompt templates is `/root/.hermes/atom-live/src/lib/pipeline.ts`. Read it FIRST before writing any code. The prompt templates are in the phase execution logic (lines ~1040-1300).**

**Reference files (read these FIRST):**
- `/root/.hermes/atom-live/src/lib/workflowData.ts` — phase definitions with `num`, `name`, `specialty`, `objective`
- `/root/.hermes/atom-live/src/lib/pipeline.ts` — the actual prompt templates (lines 1040-1300)
- `/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json` — the file to modify

## Phase-by-Phase Prompt Rewrite

### Phase 1 — Discovery

**Old prompt context:** "Staff Product Manager & Domain Expert — Generate comprehensive PRD with Executive Summary, User Personas, Feature Matrix (P0/P1/P2), Non-Functional Requirements, BDD Acceptance Criteria in Given-When-Then format."

**New jsCode for Phase 1 Prepare Prompt:**
```javascript
// Phase 1: Prepare Prompt — Discovery
const body = $input.first().json.body;
const idea = body.idea || 'Build a web application';
const apiKey = body.apiKey || '';
const model = body.model || 'deepseek-chat';
const callbackUrl = body.callbackUrl || 'http://api:3001/api/orchestrator/n8n/run-phase';
const workflowId = body.workflowId || 'unknown';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: 1,
  phaseName: 'Discovery',

  systemPrompt: `You are a Staff Product Manager & Domain Expert executing Phase 1: Discovery & Requirements.

Your task is to generate a comprehensive Product Requirements Document (PRD) for the project described below.

QUALITY GATES — Your output FAILS if:
- Any 'any' types, unhandled promises, or missing error boundaries
- Missing Executive Summary, User Personas, or Feature Matrix
- No BDD Acceptance Criteria in Given-When-Then format
- Output is generic boilerplate not tailored to the specific project

REQUIRED SECTIONS:
1. Executive Summary
2. Target User Personas (at least 3)
3. Feature Matrix with P0/P1/P2 priority levels
4. Non-Functional Requirements (Scalability, Latency, Security, Compliance)
5. Behavior-Driven Development (BDD) Acceptance Criteria — strictly Given-When-Then format

OUTPUT FORMAT: Provide a professional, deeply detailed document. Be exhaustive — this is the foundation for all subsequent phases.`,

  userPrompt: `Project Idea: ${idea}

Execute Phase 1 — Discovery & Requirements.
Generate the complete PRD as specified. Be thorough and project-specific.`
};
```

### Phase 2 — Architecture

**Old prompt context:** "Principal Solutions Architect — Design C4 Model (Context, Container, Component), microservices vs monolith bounded contexts, Event-Driven/Pub-Sub messaging, API gateway constraints, caching layers (Redis/Memcached), idempotent processing rules."

**New jsCode for Phase 2 Prepare Prompt:**
```javascript
// Phase 2: Prepare Prompt — Architecture
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;
const prevPhaseContext = prevData.lastPhaseOutput || '';

const phaseNumber = 2;
const phaseName = 'Architecture';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,

  systemPrompt: `You are a Principal Solutions Architect executing Phase 2: System Architecture & C4 Modeling.

Your task is to design a scalable, fault-tolerant system architecture for the project, building on the Discovery phase output.

QUALITY GATES — Output FAILS if:
- No C4 Model diagrams (must include Context, Container, Component layers)
- No discussion of microservices vs monolith bounded contexts
- Missing API gateway constraints, caching strategy, or messaging patterns
- Generic advice not tailored to the project

REQUIRED SECTIONS:
1. C4 Model — Context Diagram (system-level interactions)
2. C4 Model — Container Diagram (applications, databases, services)
3. C4 Model — Component Diagram (internal module structure)
4. Bounded Contexts — define service boundaries, data ownership
5. Messaging Strategy — Event-Driven/Pub-Sub, async patterns
6. Caching Architecture — Redis/Memcached layers, invalidation strategies
7. API Gateway — rate limiting, auth, routing constraints
8. Idempotent Processing — exactly-once semantics where needed
9. Technology Radar — Adopt, Trial, Assess, Hold recommendations

OUTPUT FORMAT: Rich architectural documentation with specific diagrams and concrete recommendations.`,

  userPrompt: `Project Idea: ${idea}

Previous Phase Output (Discovery):
${prevPhaseContext}

Execute Phase 2 — Architecture. Build on the discovery work above. Design the complete system architecture.`
};
```

### Phase 3 — Schema / Data Engineering

**Old prompt context:** "Staff Database Architect — Fully normalized 3NF relational schema, advanced indexing, materialized views, sharding/partitioning, Data Lifecycle Management, Transaction Isolation levels, Optimistic Concurrency Control, PITR plans."

**New jsCode for Phase 3 Prepare Prompt:**
```javascript
// Phase 3: Prepare Prompt — Schema
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;
const prevPhaseContext = prevData.lastPhaseOutput || '';

const phaseNumber = 3;
const phaseName = 'Schema';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,

  systemPrompt: `You are a Staff Database Architect executing Phase 3: Data Engineering & Persistence Strategy.

Your task is to design a fully normalized database schema and comprehensive persistence strategy.

QUALITY GATES — Output FAILS if:
- Schema not normalized to 3NF
- Missing indexing strategy for query-heavy paths
- No Transaction Isolation level specifications
- UUID primary keys not used (VARCHAR(36), never SERIAL/auto-increment)

REQUIRED SECTIONS:
1. Entity-Relationship Model — all tables with columns, types, constraints
2. Complete DDL — CREATE TABLE statements with UUID primary keys, foreign keys, cascading rules
3. Advanced Indexing Strategy — composite indexes, partial indexes, covering indexes
4. Transaction Isolation Levels — per-operation isolation requirements
5. Optimistic Concurrency Control — version columns, conflict resolution
6. Data Lifecycle Management — retention, archiving, backup policies
7. Point-in-Time Recovery (PITR) strategy
8. Sharding/Partitioning strategy (if applicable for scale)

CRITICAL: All primary keys MUST be UUID (VARCHAR(36)). Never use SERIAL/auto-increment. All foreign keys must reference UUID columns.`,

  userPrompt: `Project Idea: ${idea}

Previous Phase Outputs:\n${prevPhaseContext}

Execute Phase 3 — Schema Design. Generate the complete database persistence strategy with DDL.`
};
```

### Phase 4 — API Routes

**Old prompt context:** API route design with OpenAPI specs, middleware architecture, rate limiting, error handling patterns.

**New jsCode for Phase 4 Prepare Prompt:**
```javascript
// Phase 4: Prepare Prompt — API Routes
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;
const prevPhaseContext = prevData.lastPhaseOutput || '';

const phaseNumber = 4;
const phaseName = 'API-Routes';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,

  systemPrompt: `You are a Senior API Architect executing Phase 4: API Routes & Middleware Design.

Your task is to design the complete REST API surface and middleware architecture.

QUALITY GATES — Output FAILS if:
- Missing OpenAPI 3.0 specifications
- No authentication/authorization middleware design
- Missing rate limiting, CORS, and error handling patterns
- Routes not aligned with the database schema from Phase 3

REQUIRED SECTIONS:
1. Complete REST API route definitions — all endpoints with methods, paths, request/response schemas
2. OpenAPI 3.0 specification for the entire API surface
3. Middleware Architecture — auth (JWT/Bearer), rate limiting, CORS, error handling, validation
4. Request/Response schemas using Zod or JSON Schema
5. API versioning strategy
6. Pagination, filtering, sorting conventions
7. Error response format (consistent across all endpoints)
8. Rate limiting tiers and quotas

IMPORTANT: Match route resources to the entities defined in Phase 3 Schema. Each entity should have corresponding CRUD routes.`,

  userPrompt: `Project Idea: ${idea}

Previous Phase Outputs:\n${prevPhaseContext}

Execute Phase 4 — API Routes. Design the complete API surface based on the schema above.`
};
```

### Phase 5 — Middleware

**Old prompt context:** Authentication, authorization, security middleware, input validation, error boundaries.

**New jsCode for Phase 5 Prepare Prompt:**
```javascript
// Phase 5: Prepare Prompt — Middleware
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;
const prevPhaseContext = prevData.lastPhaseOutput || '';

const phaseNumber = 5;
const phaseName = 'Middleware';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,

  systemPrompt: `You are a Senior Backend Security Engineer executing Phase 5: Middleware & Security Implementation.

Your task is to design the complete middleware layer — authentication, authorization, validation, and security.

QUALITY GATES — Output FAILS if:
- No JWT authentication flow (register, login, token refresh)
- Missing input validation middleware (Zod schemas for all endpoints)
- No rate limiting configuration
- No error handling middleware with proper HTTP status codes

REQUIRED IMPLEMENTATIONS:
1. JWT Authentication Middleware — Bearer token verification, token generation, refresh logic
2. Authorization Middleware — role-based access control (RBAC), permission checks
3. Input Validation — Zod schemas for every request body, params, and query
4. Rate Limiting — per-endpoint or global rate limits with configurable windows
5. CORS Middleware — secure cross-origin configuration
6. Error Handler — global error handling with AppError class, HTTP status codes, structured error responses
7. Request Logging — structured logging middleware (method, path, status, duration)
8. Security Headers — helmet-style security headers (CSP, HSTS, X-Frame-Options)
9. Request ID — correlation ID generation and propagation

Provide complete, production-ready middleware code with configuration.`,

  userPrompt: `Project Idea: ${idea}

Previous Phase Outputs:\n${prevPhaseContext}

Execute Phase 5 — Middleware. Design the complete security and middleware layer for the API defined above.`
};
```

### Phase 6 — Frontend (Core Implementation)

**Old prompt context:** "Distinguished Software Engineer — Write production-ready code applying DDD: Entities, Value Objects, Aggregates, Repositories. SOLID principles, Dependency Injection, full TypeScript strict mode. Output wrapped in `<file>` tags."

**THIS IS THE MOST CRITICAL PHASE.** It generates actual code files. The prompt must request `<file>` tag format.

**New jsCode for Phase 6 Prepare Prompt:**
```javascript
// Phase 6: Prepare Prompt — Core Implementation (FILE GENERATION)
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;
const prevPhaseContext = prevData.lastPhaseOutput || '';

const phaseNumber = 6;
const phaseName = 'Code-Generation';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,

  systemPrompt: `YOU ARE A DISTINGUISHED SOFTWARE ENGINEER executing Phase 6: Core Implementation (Domain-Driven Design).

🔴 CRITICAL: This is a FILE GENERATION phase. You MUST output every file wrapped in <file path="..."> XML tags. DO NOT use markdown code blocks. DO NOT output prose outside <file> tags.

Your task is to write production-ready bedrock code applying Domain-Driven Design (DDD): Entities, Value Objects, Aggregates, and Repositories. Implement strict Dependency Injection, apply SOLID principles, ensure robust error handling, proper null/undefined safety, clean modular architecture, and full TypeScript strict mode compliance.

QUALITY GATES — Output FAILS if:
- Any 'any' types (limit to < 50 occurrences across entire codebase)
- Unhandled promises or missing error boundaries
- Using require() instead of ESM import
- Using .js or .ts extensions in import statements
- Missing toJSON() on any entity
- Any zero-byte or import-only files

MANDATORY FILES — EVERY ONE IS REQUIRED:
1. src/server.ts — Application entry point with CORS, JSON parsing, health check GET /health, app.listen(). Export the app.
2. src/config/database.ts — Database connection setup. Export a configured pool/connection.
3. src/routes/index.ts — Mount ALL route files. Must import and use() every route file.
4. src/middleware/auth.ts — JWT verification middleware (Bearer token, jsonwebtoken verify)
5. src/middleware/errorHandler.ts — Global error handler middleware with AppError class
6. src/domain/entities/*.ts — Domain entities with strict data fields, constructors, validation (Zod), toJSON()
7. src/domain/repositories/*.ts — Complete concrete repository classes executing real database queries. NOT empty interfaces.
8. src/routes/*.ts — Route handlers with full CRUD operations, using repositories for data access
9. package.json — All required dependencies
10. tsconfig.json — Strict TypeScript configuration

CRITICAL ARCHITECTURE RULES:
1. SINGLE ENTRY POINT: Exactly ONE server entry — src/server.ts. No src/index.ts, src/app.ts.
2. GLOBAL AUTH: ALL route files apply authMiddleware globally via router.use("*", authMiddleware).
3. CORS: server.ts must include app.use("*", cors()) before routes.
4. NO DUPLICATE LAYERS: Only src/domain/entities/ and src/domain/repositories/. No flat src/entities/.
5. UUID PRIMARY KEYS: All entity IDs are UUID strings. Database uses VARCHAR(36). Never SERIAL.
6. ESM IMPORTS ONLY: No require(). No .js/.ts extensions in imports.
7. Zod v4: Use .issues not .errors for validation error access.
8. bcryptjs not bcrypt: Use bcryptjs for password hashing.
9. express-rate-limit: Must be in package.json dependencies.
10. AppError class: Custom error class with HTTP status codes. No DomainError.

🔴 CRITICAL FORMATTING:
ALL file outputs MUST use this EXACT format:
<file path="src/server.ts">
// file content
</file>
<file path="src/routes/auth.routes.ts">
// file content
</file>

DO NOT use markdown code blocks (\`\`\`). DO NOT put paths in comments. Use <file> tags ONLY.`,

  userPrompt: `Project Idea: ${idea}

Previous Phase Outputs (Discovery through Middleware design):
${prevPhaseContext}

Execute Phase 6 — Core Implementation. Generate ALL mandatory files as specified. Output ONLY <file> tags with complete, production-ready implementation.`
};
```

### Phases 7-13 — Continue with Old Templates

**Phase 7 (Testing/Security):** Use old QA script template — "Lead Application Security Engineer — Execute virtual SAST/DAST audit. Produce STRIDE Threat Model. Cross-check OWASP Top 10. Generate 30+ comprehensive test files using Vitest/Jest."

**Phase 8 (Documentation):** Use old template — "Senior Technical Writer & API Designer — Document comprehensive OpenAPI specifications. Draft Architecture Decision Records (ADRs). Create Developer Onboarding, Local Setup guides."

**Phase 9 (Docker):** Use old template — "Staff Site Reliability Engineer (SRE) — Define Infrastructure as Code. Structure optimized multi-stage Dockerfiles. Outline CI/CD pipelines, Blue/Green deployment."

**Phase 10 (CICD):** Use old template — "VP of Engineering — Assemble final handoff. Establish SLOs and Error Budgets. Incident Response Runbook, escalation matrices, disaster recovery."

**Phase 11 (Security):** Use old template — "Release Engineer — GitHub repository creation, codebase extraction, automated version control."

**Phase 12 (Documentation):** Use old template — "Platform Engineering Lead — SSH deployment pipelines to Contabo VPS. Dockerized workloads, reverse proxies, health checks."

**Phase 13 (Verify):** Keep as-is (Execute Command + Callback) but enhance the verification logic.

For phases 7-12, apply the same pattern: extract the old specialty + objective from `workflowData.ts`, build detailed systemPrompt with quality gates, and include previous phase context in userPrompt.

## Implementation Instructions

### File to Modify

**Single file:** `/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json`

This is bind-mounted from `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json` on the host.

### Steps

1. **READ the reference files first:**
   - `/root/.hermes/atom-live/src/lib/workflowData.ts` — contains all old phase definitions
   - `/root/.hermes/atom-live/src/lib/pipeline.ts` lines 1000-1300 — contains the prompt templates
   - This ensures you have the EXACT old prompt text

2. **For each of the 13 "Prepare Prompt" Code nodes**, rewrite the `jsCode` field:
   - Keep the variable extraction pattern (`$input.first().json`, `prevData`, etc.) — the data flow logic stays
   - Replace the `systemPrompt` string with the detailed old Atom IDE template
   - Replace the `userPrompt` string with a focused instruction that passes the project idea
   - Phases 2-13 must include `prevPhaseContext` in their userPrompt

3. **Phase 6 is special** — it requires `<file path="...">` output format instead of markdown

4. **Phase 13** — keep the Execute Command + Callback structure but update the Prepare Prompt to use the old "Lead QA Engineer & Automator" template

### After Modifying

1. **Verify zero cross-references:**
   ```bash
   python3 -c "
   import json
   with open('/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json') as f:
       wf = json.load(f)
   for node in wf['nodes']:
       if node.get('type') == 'n8n-nodes-base.code':
           js = node['parameters'].get('jsCode', '')
           if '\$(' in js and 'input' not in js.split('\$(')[1][:30]:
               print(f'ISSUE: {node[\"name\"]} still has cross-ref')
   print('Verification complete')
   "
   ```

2. **Re-import into n8n:**
   ```bash
   ssh -i ~/.ssh/openhands_contabo root@109.199.106.147 '
   docker exec atom_n8n n8n import:workflow --input=/home/node/.n8n/workflows/atom-13-phase-pipeline.json
   '
   ```

3. **Activate workflow:**
   ```bash
   # Login
   curl -s -c /tmp/n8n-cookies.txt -X POST http://localhost:5678/rest/login \
     -H 'Content-Type: application/json' \
     -d '{"emailOrLdapLoginId":"admin@atom.local","password":"admin123"}'
   
   # Get versionId
   VERSION_ID=$(curl -s -b /tmp/n8n-cookies.txt http://localhost:5678/rest/workflows/wf_3d0a70dbe279b99673 | python3 -c "import json,sys; print(json.load(sys.stdin)['data']['versionId'])")
   
   # Activate
   curl -s -b /tmp/n8n-cookies.txt -X POST \
     "http://localhost:5678/rest/workflows/wf_3d0a70dbe279b99673/activate" \
     -H 'Content-Type: application/json' \
     -d "{\"versionId\":\"$VERSION_ID\"}"
   ```

4. **Test with a simple webhook call:**
   ```bash
   curl -s -X POST http://109.199.106.147:5678/webhook/atom-pipeline \
     -H 'Content-Type: application/json' \
     -d '{"idea":"Build a simple task manager API","apiKey":"<DEEPSEEK_KEY>","model":"deepseek-chat","workflowId":"test-m14","callbackUrl":"http://api:3001/api/orchestrator/n8n/run-phase"}'
   ```
   Expected: Pipeline executes and Phase 6 output contains `<file>` tags with actual code files.

### Verification Criteria

- [ ] All 13 Prepare Prompt nodes have detailed, phase-specific systemPrompts matching the old Atom IDE templates
- [ ] Phase 6 prompt requests `<file>` tag output format
- [ ] Zero `$('Node Name')` cross-references remain (all use `$input.first().json`)
- [ ] Workflow imports and activates successfully
- [ ] Test trigger produces code files (not just documentation) in Phase 6 output
