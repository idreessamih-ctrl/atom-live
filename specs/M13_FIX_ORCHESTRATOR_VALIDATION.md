# M13 — Fix Orchestrator API: Accept n8n Workflow IDs (Non-UUID)

## Root Cause

The orchestrator API's `/n8n/run-phase` endpoint validates `workflowId` as a UUID:

```typescript
workflowId: z.string().uuid({ message: "Invalid workflowId format" })
```

n8n sends workflow IDs like `"wf_3d0a70dbe279b99673"`, `"test-wf-m12"`, or arbitrary strings from the webhook payload. None pass UUID validation → every callback returns 400.

**Result:** The 13-phase pipeline executes all Code nodes and DeepSeek LLM calls but can never report results back to the orchestrator. The workflow always ends in "Error in workflow".

## Fix (3 Changes in `/root/.hermes/atomn8n/apps/api/src/routes/orchestrator.ts`)

### Change 1: Relax `workflowId` validation on `runPhaseSchema`

**File:** `/root/.hermes/atomn8n/apps/api/src/routes/orchestrator.ts`
**Find:**
```typescript
const runPhaseSchema = z.object({
  workflowId: z.string().uuid({ message: "Invalid workflowId format" }),
```
**Replace with:**
```typescript
const runPhaseSchema = z.object({
  workflowId: z.string().min(1, { message: "workflowId is required" }),
```

### Change 2: Auto-create workflow if it doesn't exist in `/n8n/run-phase`

Currently `run-phase` expects the workflow to already exist in the `workflows` table. If it doesn't, the phase insert will fail because of the foreign key constraint on `workflow_phases.workflow_id`.

**Find** the `POST /n8n/run-phase` handler. After the schema parse, before the phase check, add:

```typescript
// Auto-create workflow if it doesn't exist (n8n webhook ID may not match orchestrator UUIDs)
const workflowExists = await pool.query(
  "SELECT id FROM workflows WHERE id = $1",
  [workflowId]
);
if (workflowExists.rows.length === 0) {
  await pool.query(
    `INSERT INTO workflows (id, workspace_id, name, description, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
    [workflowId, "00000000-0000-0000-0000-000000000000", `n8n-${workflowId}`, "Auto-created from n8n webhook", "running"]
  );
}
```

**IMPORTANT:** The `workspace_id` foreign key requires a valid workspace UUID. Use `"00000000-0000-0000-0000-000000000000"` as a placeholder. If this causes a FK error, create a default workspace first:

```typescript
// Ensure default workspace exists
await pool.query(
  `INSERT INTO workspaces (id, name, created_at, updated_at)
   VALUES ($1, $2, NOW(), NOW())
   ON CONFLICT (id) DO NOTHING`,
  ["00000000-0000-0000-0000-000000000000", "Default (Auto)"]
);
```

Add this workspace creation at the TOP of the `/n8n/run-phase` handler, before the workflow check.

### Change 3: Handle the `output` field properly

The n8n workflow sends `output` as a JSON string (e.g. `JSON.stringify({ result: "..." })`). The schema expects `z.any()` which is fine, but the handler code does:

```typescript
const outputJson = output ? (typeof output === "string" ? output : JSON.stringify(output)) : null;
```

This is already correct — leave as-is.

## Verification

After applying the fix:

1. **Rebuild the API container:**
   ```bash
   cd /root/.hermes/atomn8n && docker compose up -d --build api
   ```

2. **Test the endpoint directly:**
   ```bash
   curl -s -X POST http://localhost:3001/api/orchestrator/n8n/run-phase \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer atom-secret-key' \
     -d '{"workflowId":"wf_3d0a70dbe279b99673","phaseNumber":1,"phaseName":"Discovery","status":"completed","output":"{\"result\":\"test ok\"}"}'
   ```
   Expected: `{"action":"continue","message":"Phase Discovery processed."}` (NOT 400)

3. **Test via n8n webhook (full pipeline):**
   ```bash
   API_KEY=$(docker exec atom_n8n printenv DEEPSEEK_API_KEY)
   curl -s -X POST http://109.199.106.147:5678/webhook/atom-pipeline \
     -H 'Content-Type: application/json' \
     -d "{\"idea\":\"Build a hello world app\",\"apiKey\":\"$API_KEY\",\"model\":\"deepseek-chat\",\"workflowId\":\"wf_3d0a70dbe279b99673\",\"callbackUrl\":\"http://api:3001/api/orchestrator/n8n/run-phase\"}"
   ```
   Expected: Pipeline phases execute and callback succeeds. Check `docker logs atom_api` for phase processing messages.

4. **Verify no more UUID validation errors:**
   ```bash
   docker logs atom_api 2>&1 | grep "Invalid workflowId"
   ```
   Should return nothing.

## File to Modify

**Single file:** `/root/.hermes/atomn8n/apps/api/src/routes/orchestrator.ts`

- Line ~33: Change `z.string().uuid(...)` to `z.string().min(1, ...)`
- ~Line 240: Add workspace + workflow auto-creation at top of `/n8n/run-phase` handler

## Build Command

```bash
cd /root/.hermes/atomn8n && docker compose up -d --build api
```

Wait for the build to complete, then run verification tests.
