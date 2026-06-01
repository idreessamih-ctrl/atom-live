# M12: Fix n8n Expression Resolver — Replace $('Node Name') with $input Chain

> **⚠️ Read CONSTRAINTS.md before any code.**

## Problem
The n8n workflow returns HTTP 500: `"Cannot read properties of undefined (reading 'node')"` on webhook trigger. n8n v2.x execution engine fails when Code nodes use `$('Node Name').first().json` to reference other nodes by name — especially nodes with special characters like `Webhook: /atom-pipeline`.

The chain is: Webhook → Phase 1 Prepare → Phase 1 Call LLM → Phase 1 Callback → Phase 2 Prepare → ... → Phase 13 Callback

## Solution
Rewrite ALL Code nodes to use ONLY `$input.first().json` (data from the directly connected upstream node). Pass ALL required data through the chain — no cross-node lookups.

## Data Flow Contract

Every Code node MUST include these fields in its output so downstream nodes have what they need:

```
{ idea, apiKey, model, callbackUrl, workflowId, phaseNumber, phaseName, systemPrompt, userPrompt, ...phase_output }
```

## Files to Modify
- **ONLY**: `/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json`

Read it first. Keep ALL node IDs, names, positions, connections, and non-JS parameters identical. Only change jsCode.

## Phase 1 - Prepare Prompt (node id: phase-1-prep)
This is the FIRST node after the webhook. Webhook output has `body` property containing the POST payload.

```js
// Phase 1: Prepare Prompt
const body = $input.first().json.body;
const idea = body.idea || 'Build a Hono/Bun app';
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
  systemPrompt: 'You are the Discovery specialist agent. Provide a professional, deep, and complete specification, implementation, or verification guide for this project phase.',
  userPrompt: `Analyze and construct the Discovery phase for the project: ${idea}`
};
```

## Phase N - Call LLM (nodes: phase-1-http through phase-12-http)
These receive data from the upstream "Prepare Prompt" node. Change N in the comment to the actual phase number. Everything else identical for all 12.

```js
// Phase N: Call DeepSeek LLM
const prepData = $input.first().json;
const apiKey = prepData.apiKey;
const model = prepData.model || 'deepseek-chat';

const requestBody = {
  model: model,
  messages: [
    { role: 'system', content: prepData.systemPrompt },
    { role: 'user', content: prepData.userPrompt }
  ]
};

try {
  const response = await this.helpers.httpRequest({
    method: 'POST',
    url: 'https://api.deepseek.com/v1/chat/completions',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    },
    body: requestBody,
    json: true
  });
  
  // Pass through all metadata so Callback has it
  return {
    llmResponse: response,
    idea: prepData.idea,
    apiKey: prepData.apiKey,
    model: prepData.model,
    callbackUrl: prepData.callbackUrl,
    workflowId: prepData.workflowId,
    phaseNumber: prepData.phaseNumber,
    phaseName: prepData.phaseName
  };
} catch (error) {
  return {
    llmResponse: null,
    error: error.message || 'LLM call failed',
    idea: prepData.idea,
    apiKey: prepData.apiKey,
    model: prepData.model,
    callbackUrl: prepData.callbackUrl,
    workflowId: prepData.workflowId,
    phaseNumber: prepData.phaseNumber,
    phaseName: prepData.phaseName
  };
}
```

## Phase N - Callback (nodes: phase-1-callback through phase-12-callback)
Receives data from the Call LLM node. Posts back to orchestrator.

```js
// Phase N: Callback POST to Orchestrator
const data = $input.first().json;
const callbackUrl = data.callbackUrl;
const apiKey = data.apiKey;
const workflowId = data.workflowId;
const phaseNumber = data.phaseNumber;
const phaseName = data.phaseName;

const llmResponse = data.llmResponse;
const error = data.error;
const choices = llmResponse ? llmResponse.choices : null;
const phaseOutput = data.phaseOutput;

let status = "completed";
let output = "";

if (error || !choices || choices.length === 0) {
  status = "failed";
  output = JSON.stringify({ error: error || "LLM request failed or returned empty choices" });
} else {
  output = JSON.stringify({ result: choices[0].message.content });
}

const response = await this.helpers.httpRequest({
  method: "POST",
  url: callbackUrl,
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer atom-secret-key"
  },
  body: {
    workflowId: workflowId,
    phaseNumber: phaseNumber,
    phaseName: phaseName,
    status: status,
    output: output
  },
  json: true
});

// Pass all metadata to next phase
return {
  callbackResponse: response,
  idea: data.idea,
  apiKey: data.apiKey,
  model: data.model,
  callbackUrl: data.callbackUrl,
  workflowId: data.workflowId,
  lastPhaseNumber: phaseNumber,
  lastPhaseName: phaseName,
  lastPhaseStatus: status,
  lastPhaseOutput: output
};
```

## Phase 2-13 - Prepare Prompt (nodes: phase-2-prep through phase-13-prep)
These receive data from the previous phase's Callback node.

```js
// Phase N: Prepare Prompt
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;

const phaseNames = [
  'Discovery', 'Architecture', 'Database Schema', 'API Design',
  'Authentication', 'Frontend Setup', 'Backend Core', 'Integration',
  'Testing Setup', 'CI/CD Pipeline', 'Documentation', 'Deployment Config'
];

const phaseNumber = N;
const phaseName = phaseNames[phaseNumber - 1];

// Include previous phase output as context
const prevPhaseContext = prevData.lastPhaseOutput || '';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,
  systemPrompt: `You are the ${phaseName} specialist agent. Provide a professional, deep, and complete specification, implementation, or verification guide for this project phase. Previous phase output: ${prevPhaseContext}`,
  userPrompt: `Analyze and construct the ${phaseName} phase for the project: ${idea}. Build on previous phase results.`
};
```

Replace `N` with the actual phase number (2 through 13). Replace `phaseNames[N-1]` array access with the actual string for safety.

## Phase 13 - Execute Command (node: phase-13-execute)
Keep unchanged — it's an ExecuteCommand node, not Code.

## Phase 13 - Callback (node: phase-13-callback)
Same pattern as Phase 1-12 Callback but for phase 13.

```js
// Phase 13: Final Callback POST to Orchestrator
const data = $input.first().json;
const callbackUrl = data.callbackUrl;
const workflowId = data.workflowId;

const response = await this.helpers.httpRequest({
  method: "POST",
  url: callbackUrl,
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer atom-secret-key"
  },
  body: {
    workflowId: workflowId,
    phaseNumber: 13,
    phaseName: 'Self-Verification',
    status: "completed",
    output: JSON.stringify({ result: "Pipeline complete — all 13 phases executed" })
  },
  json: true
});

return response;
```

## Do NOT change:
- Node `id`, `name`, `type`, `typeVersion`, `position` fields
- `connections` object
- `settings` object
- `Webhook` node
- `Phase 13 - Execute Command` node

## Verification
After writing the file:
```bash
# Count Code nodes
python3 -c "
import json
with open('/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json') as f:
    wf = json.load(f)
code = [n for n in wf['nodes'] if n['type'] == 'n8n-nodes-base.code']
print(f'Code nodes: {len(code)}')
# Verify no cross-node $() references remain
import re
for n in code:
    js = n.get('parameters',{}).get('jsCode','')
    if re.search(r"\$\('", js):
        print(f'WARNING: {n[\"name\"]} still has \$() reference')
print('Verification complete')
"
```

## Deployment
```bash
# Import updated workflow into n8n
docker exec atom_n8n n8n import:workflow --input=/home/node/.n8n/workflows/atom-13-phase-pipeline.json --separate

# If import fails, delete old workflow first:
docker exec atom_n8n n8n delete:workflow --id=wf_3d0a70dbe279b99673
# Then import again
```

## Test
```bash
curl -s -X POST http://localhost:5678/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -d '{"idea":"test hello world","workflowId":"test-123","apiKey":"sk-577...9b62","model":"deepseek-chat"}'
# Expected: HTTP 200 (not 500), execution starts
```

## Acceptance Criteria
1. Zero `$('Node Name')` cross-references in any Code node jsCode
2. All 38 Code nodes use ONLY `$input.first().json` for data access
3. Data contract maintained: every node outputs required passthrough fields
4. Workflow imported and active in n8n
5. Webhook trigger returns 200 (not 500)
6. At least Phase 1 completes with actual DeepSeek response
7. Git commit + push
