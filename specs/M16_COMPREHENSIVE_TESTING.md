# M16: Comprehensive E2E + Programmatic Testing Plan

## Context
The n8n 13-phase pipeline has been upgraded with 6 new tool capabilities (M15). Before shipping to production, we need exhaustive testing covering all scenarios.

The pipeline lives in n8n at `http://109.199.106.147:5678`, workflow ID `wf_3d0a70dbe279b99673`, webhook `POST /webhook/atom-pipeline`. Orchestrator API at `http://api:3001`.

## Phase 0: Verify Webhook is Live

Make a simple HTTP request to ensure the webhook is responsive:
```
curl -X POST http://109.199.106.147:5678/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -d '{"idea":"test-ping"}'
```
Expected: HTTP 200 with webhook acknowledgment. This just connectivity-checks.

---

## Test Suite A: Happy Path — Full Pipeline Run

**Test A1: Simple CRUD App**
Trigger the pipeline with: `"Build a simple REST API for task management with Express and SQLite. Include create, read, update, delete endpoints for tasks."`

Wait for full 13-phase execution. Validate:
1. All 13 phases complete with status "completed" (check orchestrator API)
2. Phase 6 output contains `<file>` tags with actual TypeScript code
3. Phase 6 Extract Files actually writes files to `/home/node/projects` (check via SSH to n8n worker container: `ls -la /home/node/projects/`)
4. Phase 13 Execute Command runs `npm install && npx tsc --noEmit` successfully
5. Phase 11 GitHub Push executes `git init && git add -A && git commit` successfully
6. Memory context from Phase 1 is non-empty
7. Contradiction detection output from Phase 3 shows in the callback payload

**Test A2: Complex Multi-Service App**
Trigger with: `"Build a microservices e-commerce platform with user service, product catalog, order management, and payment processing. Use PostgreSQL, Redis for caching, and RabbitMQ for messaging."`

Validate:
1. Phase 2 Architecture output mentions C4 diagrams, bounded contexts, message queues
2. Phase 3 Schema output handles multiple database schemas
3. Phase 6 generates multiple service directories (check `/home/node/projects/user-service/`, `/home/node/projects/product-catalog/`, etc.)
4. Contradiction detection catches any framework conflicts

---

## Test Suite B: Error Handling & Retry

**Test B1: Missing API Key**
Trigger with: `{"idea":"Build a todo app"}` — no apiKey field.
Expected: Phase 1 Call LLM should fail (no apiKey), retry 3 times (30s each = 90s total), then continueOnFail and report failure via callback.

**Test B2: LLM Timeout Simulation**
Trigger normally but watch for retryOnFail behavior. Any transient failure should auto-retry up to 3 times.

**Test B3: Corrupted Input**
Trigger with: `{"idea":"", "apiKey":"sk-valid"}` — empty idea.
Expected: Pipeline should still produce some output but quality gates may flag it.

---

## Test Suite C: New Tools Verification

**Test C1: Extract Files Node**
After a successful run:
1. SSH into n8n worker container
2. Verify `/home/node/projects/` exists and contains extracted files
3. Verify extracted files have correct content (not empty, not truncated)
4. Verify `<file path="...">` tags in Phase 6 output are all extracted

**Test C2: GitHub Push Node**
After Phase 11 completes:
1. SSH into n8n worker container
2. `cd /home/node/projects && git log --oneline` — should show "Atom IDE generated" commit
3. `git ls-files` — should list all generated files

**Test C3: TypeScript Compilation (Phase 13)**
1. Check Phase 13 Execute Command output for compilation errors
2. If tsc fails, check that the error is reported in the callback

**Test C4: Contradiction Detection (Phase 3)**
Trigger with deliberately contradictory requirements:
`"Build an app using React AND Vue AND Angular for the frontend, with both PostgreSQL AND MongoDB as the database, using REST AND GraphQL AND tRPC for the API"`
Check Phase 3 callback output for contradiction detection results.

**Test C5: Memory Context (Phase 1)**
Run the pipeline twice with the same workflowId. On the second run, Phase 1 should include memory context from the first run.

---

## Test Suite D: E2E Browser Testing

Navigate to n8n UI at `http://109.199.106.147:5678` and:

**Test D1: Manual Webhook Trigger**
1. Log into n8n (admin@atom.local / admin123)
2. Navigate to "Atom 13-Phase Pipeline" workflow
3. Open Executions tab
4. Manually trigger via webhook test in n8n UI
5. Watch execution progress in real-time
6. Verify execution completes all 42 nodes

**Test D2: Visual Node Verification**
1. Open workflow in editor mode
2. Verify Phase 6 - Extract Files node appears between Phase 6 Call LLM and Phase 6 Callback
3. Verify Phase 11 - GitHub Push node appears after Phase 11 Callback
4. Click each new node and verify its configuration
5. Check that retry settings are visible on Call LLM nodes (3 retries, 30s delay)

**Test D3: Execution History**
1. Review past executions in the Executions tab
2. Verify each execution shows all 42 nodes
3. Check for any failed nodes (red)
4. Click into failed nodes to see error details

---

## Test Suite E: Programmatic Validation

**Test E1: Orchestrator API Health**
```
GET http://109.199.106.147:3001/api/health
```
Expected: 200 OK

**Test E2: Execution Status Polling**
Trigger a run, then poll the orchestrator for status every 10 seconds until completion:
```
GET http://109.199.106.147:3001/api/orchestrator/status/{workflowId}
```

**Test E3: Output Quality Gates**
For completed runs, validate:
1. Phase 6 output is NOT just markdown — contains actual `<file>` tags
2. Phase 13 output mentions compilation results (success or specific errors)
3. Phase 11 GitHub Push output shows git operations
4. No phase has output == "undefined" or null
5. Total output size > 10KB (if less, something is wrong)

**Test E4: Cross-Reference Verification**
After ANY trigger, verify the workflow JSON still has 0 `$(` references (no regression).

**Test E5: Workflow JSON Integrity**
After ANY trigger, verify the workflow JSON is still valid (parseable).

---

## Sequence of Execution

1. **First**: Run A1 (simple app) — this is the primary validation
2. **Second**: Run D1+D2 (browser verification) while A1 is running
3. **Third**: Run C4 (contradiction detection)
4. **Fourth**: Run B1 (missing API key)
5. **Fifth**: Run C5 (memory context — second run)
6. **Sixth**: Run A2 (complex app)
7. **Finally**: Compile all results into a validation report

## Success Criteria

All of these must pass:
- [ ] Webhook is live (Phase 0)
- [ ] Full 13-phase run completes (Test A1)
- [ ] Extract Files writes real files to disk (Test C1)
- [ ] GitHub creates commit with all files (Test C2)
- [ ] TypeScript compilation runs (Test C3)
- [ ] Contradiction detection fires on conflicts (Test C4)
- [ ] Memory context works across runs (Test C5)
- [ ] Retry works on failure (Test B1)
- [ ] Browser UI shows all 42 nodes (Test D1, D2)
- [ ] 0 cross-reference regressions (Test E4)
- [ ] All callbacks report "completed" not "failed" (for happy path tests)

## Reporting Format

After completing all tests, produce a markdown report with:
1. Pass/Fail for each test
2. Any errors found with full error messages
3. Screenshot paths from browser tests (if available)
4. Execution times for each run
5. Any unexpected behavior
